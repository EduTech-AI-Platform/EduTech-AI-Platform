package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.base.crud.service.BaseCrudServiceImpl;
import fa.training.assessmentservice.base.crud.spec.*;
import fa.training.assessmentservice.base.crud.validation.ValidationContext;
import fa.training.assessmentservice.domain.*;
import fa.training.assessmentservice.dto.*;
import fa.training.assessmentservice.dto.QuestionDtos.*;
import fa.training.assessmentservice.enums.QuestionEnums.*;
import fa.training.assessmentservice.enums.QuestionBankStatus;
import fa.training.assessmentservice.exception.*;
import fa.training.assessmentservice.mapper.QuestionMapper;
import fa.training.assessmentservice.helper.QuestionRules;
import fa.training.assessmentservice.helper.QuestionSpecification;
import fa.training.assessmentservice.repository.*;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.service.*;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

import static fa.training.assessmentservice.helper.QuestionRules.*;

@Service
@Transactional
public class BankQuestionServiceImpl extends BaseCrudServiceImpl<Question, UUID, QuestionDTO, QuestionFilter>
        implements BankQuestionService {
    private final QuestionRepository questions;
    private final QuestionRevisionRepository revisions;
    private final RubricRepository rubrics;
    private final QuestionMapper mapper;
    private final QuestionBankRepository banks;
    private final QuestionRules rules;
    private final AssessmentQuestionRepository assessmentQuestions;

    public BankQuestionServiceImpl(AutoSpecBuilder specs, QuestionRepository questions, QuestionRevisionRepository revisions,
                                   RubricRepository rubrics, QuestionMapper mapper, QuestionBankRepository banks,
                                   QuestionRules rules, AssessmentQuestionRepository assessmentQuestions) {
        super(specs);
        this.questions = questions;
        this.revisions = revisions;
        this.rubrics = rubrics;
        this.mapper = mapper;
        this.banks = banks;
        this.rules = rules;
        this.assessmentQuestions = assessmentQuestions;
    }

    @Override
    protected QuestionRepository getRepository() {
        return questions;
    }

    @Override
    protected QuestionMapper getMapper() {
        return mapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"content"};
    }

    @Override
    public List<QuestionDTO> createBatch(List<QuestionDTO> requests) {
        if (requests == null || requests.isEmpty())
            throw new BadRequestException("At least one question is required");
        if (requests.size() > 100)
            throw new BadRequestException("A question batch cannot contain more than 100 questions");
        var created = new ArrayList<QuestionDTO>(requests.size());
        for (int i = 0; i < requests.size(); i++) {
            var request = requests.get(i);
            if (request == null)
                throw new BadRequestException("Question at index " + i + " is required");
            created.add(create(request));
        }
        return created;
    }

    @Override
    public List<QuestionDTO> updateBatch(List<QuestionDTO> requests) {
        if (requests == null || requests.isEmpty())
            throw new BadRequestException("At least one question is required");
        if (requests.size() > 100)
            throw new BadRequestException("A question batch cannot contain more than 100 questions");

        var updated = new ArrayList<QuestionDTO>(requests.size());
        var questionIds = new HashSet<UUID>();
        for (int i = 0; i < requests.size(); i++) {
            var request = requests.get(i);
            if (request == null || request.getId() == null)
                throw new BadRequestException("Question and id at index " + i + " are required");
            if (!questionIds.add(request.getId()))
                throw new BadRequestException("Question id at index " + i + " is duplicated");
            updated.add(update(request.getId(), request));
        }
        return updated;
    }

    @Override
    public Map<UUID, Long> countByBankIds(Collection<UUID> bankIds) {
        if (bankIds == null || bankIds.isEmpty()) return Map.of();
        bankIds.forEach(bankId -> requireBank(bankId, false));
        var counts = new LinkedHashMap<UUID, Long>();
        bankIds.forEach(bankId -> counts.put(bankId, 0L));
        questions.countQuestionsByBankIds(counts.keySet(), QuestionStatus.ACTIVE)
                .forEach(row -> counts.put(row.getBankId(), row.getQuestionCount()));
        return counts;
    }

    @Override
    public Page<QuestionDTO> getAll(Pageable pageable, String search, QuestionFilter filter) {
        if (pageable.getPageSize() > 100 || pageable.getSort().stream().anyMatch(order -> !Set.of("createdAt", "updatedAt", "id").contains(order.getProperty())))
            throw new BadRequestException("Unsupported question sort field");
        var queryFilter = filter == null ? new QuestionFilter() : filter;
        if (queryFilter.getBankId() != null) requireBank(queryFilter.getBankId(), false);
        Specification<Question> spec = visibleBankQuestions();
        var filterSpec = autoSpecBuilder.<Question, QuestionFilter>build(queryFilter);
        if (filterSpec != null) spec = spec.and(filterSpec);
        var questionFilter = QuestionSpecification.filters(queryFilter);
        spec = spec == null ? questionFilter : spec.and(questionFilter);
        if (search != null && !search.isBlank()) spec = spec.and(QuestionSpecification.search(search));
        return questions.findAll(spec, pageable).map(this::toResponse);
    }

    @Override
    public QuestionDTO getById(UUID id) {
        return toResponse(getEntity(id));
    }

    @Override
    public QuestionDTO create(QuestionDTO request) {
        return hideHiddenCasesForStudents(super.create(request));
    }

    @Override
    public QuestionDTO update(UUID id, QuestionDTO request) {
        return hideHiddenCasesForStudents(super.update(id, request));
    }

    @Override
    public void delete(UUID id) {
        delete(id, null);
    }

    @Override
    public void delete(UUID id, Long expectedLockVersion) {
        var question = getEntity(id);
        requireBank(question.getBank().getId(), true);
        rules.version(expectedLockVersion, question.getLockVersion());
        if (question.getStatus() != QuestionStatus.ARCHIVED)
            throw new BadRequestException("Only archived questions can be deleted");
        if (assessmentQuestions.existsByQuestion_Id(id))
            throw new BadRequestException("This question cannot be deleted because it has already been used in an assessment.");
        questions.delete(question);
    }

    @Override
    protected void beforeCreate(Question question, QuestionDTO request, ValidationContext validation) {
        validateFor(request, true);
        var bank = requireBank(request.getBankId(), true);
        if (bank.getQuestionType() != request.getType())
            throw invalid("Question type must match the question bank type");
        question.setBank(bank);
        question.setStatus(QuestionStatus.ACTIVE);
        question.getRevisions().add(newRevision(question, request));
    }

    @Override
    protected void beforeUpdate(Question question, QuestionDTO request, ValidationContext validation) {
        requireBank(question.getBank().getId(), true);
        rules.version(request.getExpectedLockVersion(), question.getLockVersion());
        if (question.getStatus() == QuestionStatus.ARCHIVED)
            throw new BadRequestException("Restore archived question before editing");
        validateFor(request, question.getStatus() == QuestionStatus.ACTIVE);
        if (!question.getBank().getId().equals(request.getBankId()) || question.getType() != request.getType())
            throw invalid("Question bank and type cannot be changed");
        if (question.getBank().getQuestionType() != request.getType())
            throw invalid("Question type must match the question bank type");
        question.setCurrentRevisionNumber(question.getCurrentRevisionNumber() + 1);
        question.getRevisions().add(newRevision(question, request));
    }

    @Override
    public QuestionDTO setOptions(UUID id, OptionsCommand command) {
        var question = writable(id);
        if (question.getType() != QuestionType.QUIZ) throw invalid("Only quiz questions have options");
        var request = mapper.toResponse(question);
        request.setOptions(command.options());
        request.setExpectedLockVersion(command.expectedLockVersion());
        return update(id, request);
    }

    @Override
    public QuestionDTO setAnswers(UUID id, AnswersCommand command) {
        var question = writable(id);
        if (question.getType() != QuestionType.QUIZ) throw invalid("Only quiz questions have answers");
        var request = mapper.toResponse(question);
        var knownIds = request.getOptions().stream().map(QuestionOptionDTO::getId).collect(Collectors.toSet());
        if (command.correctOptionIds() == null || !knownIds.containsAll(command.correctOptionIds()))
            throw invalid("Unknown option IDs in current revision");
        request.getOptions().forEach(option -> option.setIsCorrect(command.correctOptionIds().contains(option.getId())));
        request.setExpectedLockVersion(command.expectedLockVersion());
        return update(id, request);
    }

    @Override
    public QuestionDTO status(UUID id, QuestionStatus target, VersionCommand command) {
        var question = getEntity(id);
        requireBank(question.getBank().getId(), true);
        rules.version(command.expectedLockVersion(), question.getLockVersion());
        if (question.getStatus() == target) throw new BadRequestException("Question already has requested status");
        if (target == QuestionStatus.ACTIVE) {
            validateFor(mapper.toResponse(question), true);
        }
        question.setStatus(target);
        return hideHiddenCasesForStudents(mapper.toResponse(questions.saveAndFlush(question)));
    }

    @Override
    public List<QuestionDTO> history(UUID id) {
        var question = getEntity(id);
        return revisions.findByQuestionIdOrderByRevisionNumberDesc(id)
                .stream().map(mapper::toRevisionResponse).map(this::hideHiddenCasesForStudents).toList();
    }

    @Override
    public QuestionDTO restoreRevision(UUID id, int number, VersionCommand command) {
        writable(id);
        var revision = revisions.findByQuestionIdAndRevisionNumber(id, number)
                .orElseThrow(() -> new ResourceNotFoundException("Question revision not found"));
        var request = mapper.toRevisionResponse(revision);
        request.setExpectedLockVersion(command.expectedLockVersion());
        return update(id, request);
    }

    @Override
    public List<QuestionDTO> export(QuestionFilter filter) {
        var queryFilter = filter == null ? new QuestionFilter() : filter;
        if (queryFilter.getBankId() != null) requireBank(queryFilter.getBankId(), false);
        Specification<Question> spec = visibleBankQuestions();
        var filterSpec = autoSpecBuilder.<Question, QuestionFilter>build(queryFilter);
        if (filterSpec != null) spec = spec.and(filterSpec);
        var questionFilter = QuestionSpecification.filters(queryFilter);
        spec = spec == null ? questionFilter : spec.and(questionFilter);
        if (queryFilter.getSearch() != null && !queryFilter.getSearch().isBlank())
            spec = spec.and(QuestionSpecification.search(queryFilter.getSearch()));
        if (questions.count(spec) > 2000) throw invalid("Export limit is 2000 questions; narrow the filters");
        return questions.findAll(spec, Sort.by(Sort.Direction.DESC, "updatedAt").and(Sort.by("id")))
                .stream().map(this::toResponse).toList();
    }

    @Override
    public void validateFor(QuestionDTO request, boolean active) {
        rules.validate(request, active);
        requireBank(request.getBankId(), true);
        if (request.getRubricId() != null) rubrics.findById(request.getRubricId())
                .filter(rubric -> rubric.getDeletedAt() == null)
                .orElseThrow(() -> invalid("Rubric not found"));
    }

    private Question writable(UUID id) {
        var question = getEntity(id);
        if (question.getStatus() == QuestionStatus.ARCHIVED) throw new BadRequestException("Question is archived");
        return question;
    }

    private QuestionDTO toResponse(Question question) {
        return hideHiddenCasesForStudents(mapper.toResponse(question));
    }

    private QuestionDTO hideHiddenCasesForStudents(QuestionDTO response) {
        boolean isStudent = CurrentActor.current()
                .map(actor -> actor.roles().stream().anyMatch(role -> "STUDENT".equalsIgnoreCase(role)))
                .orElse(false);
        if (isStudent && response.getCodingConfig() != null && response.getCodingConfig().getTestCases() != null)
            response.getCodingConfig().setTestCases(response.getCodingConfig().getTestCases().stream()
                    .filter(testCase -> testCase.getVisibility() == CodingTestCaseVisibility.SAMPLE)
                    .toList());
        return response;
    }

    private Question getEntity(UUID id) {
        var question = questions.findById(id).orElseThrow(() -> new ResourceNotFoundException("Question not found"));
        requireBank(question.getBank().getId(), false);
        return question;
    }

    private Specification<Question> visibleBankQuestions() {
        var actor = CurrentActor.require();
        return (root, query, cb) -> {
            var bank = root.join("bank");
            var faLibrary = cb.or(cb.isTrue(bank.get("shared")), cb.isNull(bank.get("createdBy")));
            var publishedFaLibrary = cb.and(faLibrary, bank.get("status").in(QuestionBankStatus.PUBLISHED, QuestionBankStatus.ARCHIVED));
            boolean admin = actor.roles().stream().anyMatch(role -> "ADMIN".equalsIgnoreCase(role));
            boolean teacher = actor.roles().stream().anyMatch(role -> "TEACHER".equalsIgnoreCase(role));
            if (admin) return faLibrary;
            if (!teacher && actor.roles().stream().anyMatch(role -> "STUDENT".equalsIgnoreCase(role))) return publishedFaLibrary;
            if (teacher) return cb.or(publishedFaLibrary, cb.and(
                    cb.isFalse(bank.get("shared")),
                    cb.equal(bank.get("createdBy"), actor.requireUserId())));
            return cb.equal(bank.get("createdBy"), actor.requireUserId());
        };
    }

    private QuestionBank requireBank(UUID id, boolean writable) {
        if (id == null) throw invalid("bankId is required");
        var bank = banks.findById(id).orElseThrow(() -> new ResourceNotFoundException("Question bank not found"));
        var actor = CurrentActor.require();
        boolean admin = actor.roles().stream().anyMatch(role -> "ADMIN".equalsIgnoreCase(role));
        boolean teacher = actor.roles().stream().anyMatch(role -> "TEACHER".equalsIgnoreCase(role));
        boolean faLibrary = bank.isShared() || bank.getCreatedBy() == null;
        boolean publishedFaLibrary = faLibrary && (bank.getStatus() == QuestionBankStatus.PUBLISHED
                || bank.getStatus() == QuestionBankStatus.ARCHIVED);
        boolean ownedLibrary = teacher && !bank.isShared() && Objects.equals(bank.getCreatedBy(), actor.userId());
        boolean visible = admin ? faLibrary : teacher ? publishedFaLibrary || ownedLibrary : publishedFaLibrary;
        boolean manageable = admin ? faLibrary : ownedLibrary;
        if (bank.getStatus() == QuestionBankStatus.DELETED || (writable ? !manageable : !visible))
            throw new ResourceNotFoundException("Question bank not found");
        if (writable && bank.getStatus() == QuestionBankStatus.ARCHIVED)
            throw new BadRequestException("Question bank is archived");
        if (writable && bank.getStatus() == QuestionBankStatus.PUBLISHED)
            throw new BadRequestException("Move the Question Bank to Draft before editing its questions");
        return bank;
    }

    private QuestionRevision newRevision(Question question, QuestionDTO request) {
        var revision = mapper.toRevisionEntity(request);
        revision.setQuestion(question);
        revision.setRevisionNumber(question.getCurrentRevisionNumber());
        if (revision.getContentFormat() == null || revision.getContentFormat().isBlank())
            revision.setContentFormat(request.getType() == QuestionType.QUIZ ? "TEXT" : "MARKDOWN");
        if (request.getEstimatedDurationSeconds() == null && question.getType() == QuestionType.QUIZ)
            revision.setEstimatedDurationSeconds(90);
        if (request.getOptions() != null) for (int i = 0; i < request.getOptions().size(); i++) {
            var option = mapper.toOptionEntity(request.getOptions().get(i));
            option.setRevision(revision);
            option.setOrderIndex(i);
            revision.getOptions().add(option);
        }
        if (request.getType() == QuestionType.ESSAY) {
            var config = request.getEssayConfig() == null ? new EssayQuestionConfigDTO() : request.getEssayConfig();
            var settings = new EssayQuestionSettings();
            settings.setRevision(revision);
            settings.setAllowedSubmissionModes(config.getAllowedSubmissionModes() == null || config.getAllowedSubmissionModes().isEmpty()
                    ? new LinkedHashSet<>(Set.of(EssaySubmissionMode.TEXT))
                    : new LinkedHashSet<>(config.getAllowedSubmissionModes()));
            settings.setAllowedFileExtensions(config.getAllowedFileExtensions() == null
                    ? new LinkedHashSet<>() : new LinkedHashSet<>(config.getAllowedFileExtensions()));
            settings.setMaxFileSizeBytes(config.getMaxFileSizeBytes());
            revision.setEssaySettings(settings);
        }
        if (request.getType() == QuestionType.CODING) {
            var config = request.getCodingConfig();
            var settings = new CodingQuestionSettings();
            settings.setRevision(revision);
            settings.setInputDescription(config.getInputDescription());
            settings.setOutputDescription(config.getOutputDescription());
            settings.setConstraints(config.getConstraints());
            settings.setTimeLimitMs(config.getTimeLimitMs() == null ? 2000 : config.getTimeLimitMs());
            settings.setMemoryLimitMb(config.getMemoryLimitMb() == null ? 256 : config.getMemoryLimitMb());
            settings.setNetworkAccessAllowed(Boolean.TRUE.equals(config.getNetworkAccessAllowed()));
            settings.setFileSystemAccessAllowed(Boolean.TRUE.equals(config.getFileSystemAccessAllowed()));
            settings.setProcessLimit(config.getProcessLimit() == null ? 1 : config.getProcessLimit());
            for (var languageDto : config.getLanguages() == null ? List.<CodingLanguageConfigDTO>of() : config.getLanguages()) {
                var language = new CodingLanguageTemplate();
                language.setSettings(settings);
                language.setLanguage(languageDto.getLanguage());
                language.setStarterCode(languageDto.getStarterCode() == null ? "" : languageDto.getStarterCode());
                settings.getLanguages().add(language);
            }
            var testCases = config.getTestCases() == null ? List.<CodingTestCaseDTO>of() : config.getTestCases();
            for (int i = 0; i < testCases.size(); i++) {
                var testCaseDto = testCases.get(i);
                var testCase = mapper.toTestCaseEntity(testCaseDto);
                testCase.setSettings(settings);
                testCase.setOrderIndex(testCaseDto.getOrderIndex() == null ? i : testCaseDto.getOrderIndex());
                settings.getTestCases().add(testCase);
            }
            revision.setCodingSettings(settings);
        }
        revision.setSearchText(normalize(revision.getContent() + " "
                + Objects.toString(revision.getExplanation(), "") + " " + Objects.toString(revision.getAnswer(), "") + " " + revision.getOptions().stream()
                .map(QuestionOption::getContent).collect(Collectors.joining(" "))));
        return revision;
    }
}
