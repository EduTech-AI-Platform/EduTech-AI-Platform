package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.base.crud.domain.BaseCrudRepository;
import fa.training.assessmentservice.base.crud.mapper.BaseCrudMapper;
import fa.training.assessmentservice.base.crud.service.BaseCrudServiceImpl;
import fa.training.assessmentservice.base.crud.spec.AutoSpecBuilder;
import fa.training.assessmentservice.base.crud.validation.ValidationContext;
import fa.training.assessmentservice.domain.Assessment;
import fa.training.assessmentservice.domain.AssessmentBank;
import fa.training.assessmentservice.domain.AssessmentQuestion;
import fa.training.assessmentservice.domain.QuestionRevision;
import fa.training.assessmentservice.domain.QuestionBank;
import fa.training.assessmentservice.enums.QuestionEnums;
import fa.training.assessmentservice.helper.AssessmentQuestionAvailability;
import fa.training.assessmentservice.helper.AssessmentQuestionSelection;
import fa.training.assessmentservice.dto.AssessmentBankDTO;
import fa.training.assessmentservice.dto.AssessmentAvailabilityRequest;
import fa.training.assessmentservice.dto.AssessmentAvailabilityResponse;
import fa.training.assessmentservice.dto.AssessmentDTO;
import fa.training.assessmentservice.dto.AssessmentFilter;
import fa.training.assessmentservice.dto.AssessmentQuestionCandidateDTO;
import fa.training.assessmentservice.dto.AssessmentQuestionSelectionRequest;
import fa.training.assessmentservice.dto.AssessmentBankQuestionStatsDTO;
import fa.training.assessmentservice.dto.AssessmentBankQuestionStatsRequest;
import fa.training.assessmentservice.enums.AssessmentStatus;
import fa.training.assessmentservice.enums.AssessmentType;
import fa.training.assessmentservice.enums.QuestionBankStatus;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.repository.AssessmentCategoryRepository;
import fa.training.assessmentservice.mapper.AssessmentMapper;
import fa.training.assessmentservice.repository.AssessmentRepository;
import fa.training.assessmentservice.repository.QuestionBankRepository;
import fa.training.assessmentservice.repository.AssessmentBankQuestionStatsRepository;
import fa.training.assessmentservice.exception.ResourceNotFoundException;
import fa.training.assessmentservice.exception.AssessmentConflictException;
import org.springframework.beans.factory.annotation.Autowired;
import fa.training.assessmentservice.service.AssessmentService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import fa.training.assessmentservice.domain.AssessmentPolicy;
import fa.training.assessmentservice.repository.AssessmentPolicyRepository;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import java.util.*;

@Service
public class AssessmentServiceImpl extends BaseCrudServiceImpl<Assessment, UUID
        , AssessmentDTO, AssessmentFilter> implements AssessmentService {
    private final AssessmentRepository assessmentRepository;
    private final AssessmentMapper assessmentMapper;
    private final AssessmentCategoryRepository categoryRepository;
    private QuestionBankRepository questionBankRepository;
    private AssessmentQuestionAvailability questionAvailability;
    private AssessmentQuestionSelection questionSelection;
    private AssessmentPolicyRepository assessmentPolicyRepository;
    private AssessmentBankQuestionStatsRepository bankQuestionStatsRepository;

    public AssessmentServiceImpl(AutoSpecBuilder autoSpecBuilder,
                                 AssessmentRepository assessmentRepository,
                                 AssessmentMapper assessmentMapper,
                                 AssessmentCategoryRepository categoryRepository) {
        super(autoSpecBuilder);
        this.assessmentMapper = assessmentMapper;
        this.assessmentRepository = assessmentRepository;
        this.categoryRepository = categoryRepository;
    }

    public AssessmentServiceImpl(
            AutoSpecBuilder autoSpecBuilder,
            AssessmentRepository assessmentRepository,
            AssessmentMapper assessmentMapper,
            AssessmentCategoryRepository categoryRepository,
            QuestionBankRepository questionBankRepository,
            AssessmentQuestionAvailability questionAvailability,
            AssessmentPolicyRepository assessmentPolicyRepository
    ) {
        this(
                autoSpecBuilder,
                assessmentRepository,
                assessmentMapper,
                categoryRepository
        );
        this.questionBankRepository = questionBankRepository;
        this.questionAvailability = questionAvailability;
        this.assessmentPolicyRepository = assessmentPolicyRepository;
    }

    public AssessmentServiceImpl(
            AutoSpecBuilder autoSpecBuilder,
            AssessmentRepository assessmentRepository,
            AssessmentMapper assessmentMapper,
            AssessmentCategoryRepository categoryRepository,
            QuestionBankRepository questionBankRepository,
            AssessmentQuestionAvailability questionAvailability,
            AssessmentPolicyRepository assessmentPolicyRepository,
            AssessmentQuestionSelection questionSelection
    ) {
        this(autoSpecBuilder, assessmentRepository, assessmentMapper, categoryRepository,
                questionBankRepository, questionAvailability, assessmentPolicyRepository);
        this.questionSelection = questionSelection;
    }

    @Autowired
    public AssessmentServiceImpl(
            AutoSpecBuilder autoSpecBuilder,
            AssessmentRepository assessmentRepository,
            AssessmentMapper assessmentMapper,
            AssessmentCategoryRepository categoryRepository,
            QuestionBankRepository questionBankRepository,
            AssessmentQuestionAvailability questionAvailability,
            AssessmentPolicyRepository assessmentPolicyRepository,
            AssessmentQuestionSelection questionSelection,
            AssessmentBankQuestionStatsRepository bankQuestionStatsRepository
    ) {
        this(autoSpecBuilder, assessmentRepository, assessmentMapper, categoryRepository,
                questionBankRepository, questionAvailability, assessmentPolicyRepository, questionSelection);
        this.bankQuestionStatsRepository = bankQuestionStatsRepository;
    }

    @Override
    @Transactional
    public AssessmentDTO publish(UUID id) {
        Assessment assessment = assessmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment not found"));
        ValidationContext context = new ValidationContext();
        if (assessment.getStatus() != AssessmentStatus.DRAFT) {
            throw new AssessmentConflictException("Only draft assessments can be published");
        }
        if (assessment.getContentTypes() == null || assessment.getContentTypes().isEmpty()) {
            context.add("contentTypes", "At least one assessment content type is required");
        }
//        if (assessment.getTenantId() == null) {
//            context.add("tenantId", "Tenant ID is required before publishing");
//        }
        context.throwIfErrors();

        applyQuestionConfiguration(assessment, assessmentMapper.toResponse(assessment), context, false);
        context.throwIfErrors();
        if (questionSelection == null) {
            List<AssessmentQuestion> selected = questionAvailability.select(assessment, context);
            context.throwIfErrors();
            assessment.getSelectedQuestions().clear();
            assessment.getSelectedQuestions().addAll(selected);
        } else {
            questionSelection.fillRandom(assessment, context);
            context.throwIfErrors();
            questionSelection.validateComplete(assessment, context);
            context.throwIfErrors();
        }

        assessment.setStatus(AssessmentStatus.PUBLISHED);
        return assessmentMapper.toResponse(assessmentRepository.saveAndFlush(assessment));
    }

    @Override
    @Transactional
    public AssessmentDTO duplicate(UUID id) {
        Assessment source = assessmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment not found"));
        AssessmentDTO request = assessmentMapper.toResponse(source);
        String suffix = " (bản sao)";
        String title = source.getTitle();
        request.setTitle(title.substring(0, Math.min(title.length(), 100 - suffix.length())) + suffix);

        AssessmentDTO created = super.create(request);
        Assessment duplicate = assessmentRepository.findById(created.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Duplicated assessment not found"));
        copyPolicyLink(source, duplicate);
        return created;
    }

    @Override
    @Transactional(readOnly = true)
    public AssessmentDTO getById(UUID id) {
        Assessment assessment = assessmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment not found"));
        AssessmentDTO response = assessmentMapper.toResponse(assessment);
        Map<UUID, AssessmentBankDTO> banks = new HashMap<>();
        for (AssessmentBankDTO bank : response.getBanks()) {
            banks.put(bank.getBankId(), bank);
        }
        for (AssessmentQuestion selected : assessment.getSelectedQuestions()) {
            QuestionRevision revision = selected.getRevision();
            List<AssessmentBankDTO.SelectedOption> options = revision.getOptions().stream()
                    .map(option -> new AssessmentBankDTO.SelectedOption(
                            option.getId(), option.getContent(), option.getOrderIndex()))
                    .toList();
            AssessmentBankDTO.SelectedQuestion question = new AssessmentBankDTO.SelectedQuestion(
                    selected.getQuestion().getId(), revision.getRevisionNumber(),
                    selected.getQuestion().getType(), selected.getDifficulty(),
                    revision.getContent(), revision.getQuizType(), revision.getPoints(),
                    revision.getEstimatedDurationSeconds(), revision.getMinWords(),
                    revision.getMaxWords(), revision.getRubricId(), options);
            AssessmentBankDTO bank = banks.get(selected.getBank().getId());
            if (bank != null) bank.getQuestions().add(question);
        }
        return response;
    }

    @Override
    @Transactional(readOnly = true)
    public AssessmentAvailabilityResponse checkAvailability(AssessmentAvailabilityRequest request) {
        AssessmentDTO draft = new AssessmentDTO();
        draft.setContentTypes(request.contentTypes());
        draft.setQuestionCount(request.questionCount());
        draft.setEasyCount(request.easyCount());
        draft.setMediumCount(request.mediumCount());
        draft.setHardCount(request.hardCount());
        draft.setBanks(request.banks());

        Assessment assessment = new Assessment();
        assessment.setQuestionCount(request.questionCount());
        assessment.setEasyCount(request.easyCount());
        assessment.setMediumCount(request.mediumCount());
        assessment.setHardCount(request.hardCount());

        ValidationContext context = new ValidationContext();
        applyQuestionConfiguration(assessment, draft, context, true);
        if (!context.hasErrors()) {
            questionAvailability.validate(assessment, context);
        }

        List<String> warnings = context.getErrors().values().stream()
                .flatMap(List::stream)
                .distinct()
                .toList();
        return new AssessmentAvailabilityResponse(!context.hasErrors(), warnings);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AssessmentBankQuestionStatsDTO> getBankQuestionStats(AssessmentBankQuestionStatsRequest request) {
        if (request == null || request.bankIds() == null || request.bankIds().isEmpty()) {
            throw new fa.training.assessmentservice.exception.BadRequestException("At least one question bank is required");
        }
        if (request.bankIds().size() > 100 || new HashSet<>(request.bankIds()).size() != request.bankIds().size()) {
            throw new fa.training.assessmentservice.exception.BadRequestException("Provide up to 100 unique question banks");
        }
        if (bankQuestionStatsRepository == null) {
            throw new IllegalStateException("Question bank statistics are unavailable");
        }

        CurrentActor actor = CurrentActor.require();
        List<QuestionBank> banks = request.bankIds().stream().map(bankId -> {
            QuestionBank bank = questionBankRepository.findById(bankId)
                    .orElseThrow(() -> new ResourceNotFoundException("Published question bank was not found"));
            if (bank.getStatus() != QuestionBankStatus.PUBLISHED || !canUsePublishedBank(bank, actor)) {
                throw new ResourceNotFoundException("Published question bank was not found");
            }
            return bank;
        }).toList();

        Map<UUID, long[]> countsByBank = new HashMap<>();
        banks.forEach(bank -> countsByBank.put(bank.getId(), new long[3]));
        bankQuestionStatsRepository.countActiveQuestionsByBankAndDifficulty(
                countsByBank.keySet(), fa.training.assessmentservice.enums.QuestionEnums.QuestionStatus.ACTIVE)
                .forEach(row -> {
                    long[] counts = countsByBank.get(row.getBankId());
                    if (counts == null || row.getDifficulty() == null) return;
                    int index = switch (row.getDifficulty()) {
                        case EASY -> 0;
                        case MEDIUM -> 1;
                        case HARD -> 2;
                    };
                    counts[index] = row.getQuestionCount() == null ? 0 : row.getQuestionCount();
                });

        return banks.stream().map(bank -> {
            long[] counts = countsByBank.get(bank.getId());
            return new AssessmentBankQuestionStatsDTO(bank.getId(), bank.getName(), bank.getQuestionType(),
                    counts[0] + counts[1] + counts[2], counts[0], counts[1], counts[2]);
        }).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Page<AssessmentQuestionCandidateDTO> getQuestionCandidates(
            UUID id, UUID bankId,
            QuestionEnums.QuestionType type,
            QuestionEnums.Difficulty difficulty,
            String search, Pageable pageable) {
        Assessment assessment = assessmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment not found"));
        requireDraft(assessment);
        return questionSelection.candidates(assessment, bankId, type, difficulty, search, pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AssessmentQuestionCandidateDTO> getSelectedQuestions(UUID id) {
        Assessment assessment = assessmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment not found"));
        return questionSelection.selected(assessment);
    }

    @Override
    @Transactional
    public List<AssessmentQuestionCandidateDTO> replaceSelectedQuestions(
            UUID id, AssessmentQuestionSelectionRequest request) {
        Assessment assessment = assessmentRepository.findByIdForVersioning(id)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment not found"));
        requireDraft(assessment);
        ValidationContext context = new ValidationContext();
        questionSelection.replace(assessment, request, context);
        context.throwIfErrors();
        return questionSelection.selected(assessmentRepository.saveAndFlush(assessment));
    }

    @Override
    @Transactional
    public List<AssessmentQuestionCandidateDTO> fillRandomQuestions(UUID id) {
        Assessment assessment = assessmentRepository.findByIdForVersioning(id)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment not found"));
        requireDraft(assessment);
        ValidationContext context = new ValidationContext();
        questionSelection.fillRandom(assessment, context);
        context.throwIfErrors();
        return questionSelection.selected(assessmentRepository.saveAndFlush(assessment));
    }

    private void requireDraft(Assessment assessment) {
        if (assessment.getStatus() != AssessmentStatus.DRAFT) {
            throw new AssessmentConflictException("Only draft assessments can change their questions");
        }
    }

    @Override
    public Page<AssessmentDTO> getAll(Pageable pageable, String search, AssessmentFilter filter) {
        Specification<Assessment> spec = autoSpecBuilder.build(filter);
        if (spec == null) {
            spec = Specification.unrestricted();
        }

        if (search != null && !search.isBlank()) {
            String likePattern = "%" + search.toLowerCase() + "%";
            Specification<Assessment> searchSpec = (root, query, criteriaBuilder) ->
                    criteriaBuilder.or(
                            criteriaBuilder.like(criteriaBuilder.lower(root.get("title")), likePattern),
                            criteriaBuilder.like(criteriaBuilder.lower(root.get("description")), likePattern)
                    );
            spec = spec.and(searchSpec);
        }

        Specification<Assessment> latestVersionSpec = (root, query, criteriaBuilder) -> {
            Subquery<Integer> newerVersionQuery = query.subquery(Integer.class);
            Root<Assessment> newerVersion = newerVersionQuery.from(Assessment.class);
            newerVersionQuery.select(criteriaBuilder.literal(1))
                    .where(
                            criteriaBuilder.equal(newerVersion.get("seriesId"), root.get("seriesId")),
                            criteriaBuilder.or(
                                    criteriaBuilder.and(
                                            root.get("versionNumber").isNotNull(),
                                            criteriaBuilder.greaterThan(
                                                    newerVersion.get("versionNumber"),
                                                    root.get("versionNumber")
                                            )
                                    ),
                                    criteriaBuilder.and(
                                            root.get("versionNumber").isNull(),
                                            newerVersion.get("versionNumber").isNotNull()
                                    )
                            )
                    );

            return criteriaBuilder.or(
                    root.get("seriesId").isNull(),
                    criteriaBuilder.not(criteriaBuilder.exists(newerVersionQuery))
            );
        };

        return assessmentRepository.findAll(spec.and(latestVersionSpec), pageable)
                .map(assessmentMapper::toResponse);
    }

    @Override
    @Transactional
    public AssessmentDTO update(UUID id, AssessmentDTO request) {
        Assessment current = assessmentRepository.findByIdForVersioning(id)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment not found"));
        if (current.getStatus() != AssessmentStatus.PUBLISHED
                && current.getStatus() != AssessmentStatus.CLOSED) {
            if (current.getStatus() == AssessmentStatus.ARCHIVED) {
                throw new AssessmentConflictException("Archived assessment versions cannot be edited");
            }
            return super.update(id, request);
        }

        Assessment draft = prepareNextDraft(current);
        ValidationContext context = new ValidationContext();
        beforeUpdate(draft, request, context);
        context.throwIfErrors();
        assessmentMapper.update(draft, request);

        Assessment saved = assessmentRepository.saveAndFlush(draft);

        copyPolicyLink(current, saved);

        return assessmentMapper.toResponse(saved);
    }

    @Override
    @Transactional
    public Assessment preparePolicyChange(UUID id) {
        Assessment current = assessmentRepository.findByIdForVersioning(id)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Assessment not found")
                );

        if (current.getStatus() == AssessmentStatus.DRAFT) {
            return current;
        }

        if (current.getStatus() != AssessmentStatus.PUBLISHED) {
            throw new AssessmentConflictException(
                    "Policy can be changed only for draft or published assessments"
            );
        }

        Assessment draft = prepareNextDraft(current);

        return assessmentRepository.saveAndFlush(draft);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AssessmentDTO> getVersions(UUID id) {
        Assessment assessment = assessmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment not found"));
        if (assessment.getSeriesId() == null) {
            return List.of(assessmentMapper.toResponse(assessment));
        }
        return assessmentRepository.findBySeriesIdOrderByVersionNumberAsc(assessment.getSeriesId())
                .stream().map(assessmentMapper::toResponse).toList();
    }

    private Assessment copyAsNextDraft(Assessment current) {
        Assessment draft = new Assessment();
        draft.setIsActive(current.getIsActive());
        draft.setTenantId(current.getTenantId());
        draft.setSeriesId(current.getSeriesId());
        draft.setVersionNumber(current.getVersionNumber() + 1);
        draft.setStatus(AssessmentStatus.DRAFT);
        draft.setTitle(current.getTitle());
        draft.setDescription(current.getDescription());
        draft.setCategory(current.getCategory());
        draft.setType(current.getType());
        draft.setContentTypes(new ArrayList<>(current.getContentTypes()));
        draft.setDurationMinutes(current.getDurationMinutes());
        draft.setQuestionCount(current.getQuestionCount());
        draft.setEasyCount(current.getEasyCount());
        draft.setMediumCount(current.getMediumCount());
        draft.setHardCount(current.getHardCount());
        draft.setMaxAttempts(current.getMaxAttempts());
        for (AssessmentBank source : current.getBanks()) {
            AssessmentBank copied = new AssessmentBank();
            copied.setAssessment(draft);
            copied.setBank(source.getBank());
            copied.setQuestionCount(source.getQuestionCount());
            copied.setEasyCount(source.getEasyCount());
            copied.setMediumCount(source.getMediumCount());
            copied.setHardCount(source.getHardCount());
            draft.getBanks().add(copied);
        }
        for (AssessmentQuestion source : current.getSelectedQuestions()) {
            AssessmentQuestion copied = new AssessmentQuestion();
            copied.setAssessment(draft);
            copied.setBank(source.getBank());
            copied.setQuestion(source.getQuestion());
            copied.setRevision(source.getRevision());
            copied.setDifficulty(source.getDifficulty());
            copied.setOrderIndex(source.getOrderIndex());
            draft.getSelectedQuestions().add(copied);
        }
        return draft;
    }

    private Assessment prepareNextDraft(Assessment current) {
        UUID seriesId = current.getSeriesId();

        if (seriesId == null) {
            seriesId = current.getId();
            current.setSeriesId(seriesId);
            current.setVersionNumber(1);
            assessmentRepository.saveAndFlush(current);
        }

        if (current.getVersionNumber() == null) {
            current.setVersionNumber(1);
            assessmentRepository.saveAndFlush(current);
        }

        Assessment latest = assessmentRepository
                .findFirstBySeriesIdOrderByVersionNumberDesc(seriesId)
                .orElse(current);

        if (!latest.getId().equals(current.getId())) {
            throw new AssessmentConflictException(
                    "A newer assessment version exists; edit that version instead"
            );
        }

        return copyAsNextDraft(current);
    }

    @Override
    protected BaseCrudRepository<Assessment, UUID> getRepository() {
        return assessmentRepository;
    }

    @Override
    protected BaseCrudMapper<Assessment, AssessmentDTO> getMapper() {
        return assessmentMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"title", "description"};
    }

    @Override
    protected void beforeCreate(Assessment assessment, AssessmentDTO dto, ValidationContext context) {
        assessment.setSeriesId(UUID.randomUUID());
        assessment.setVersionNumber(1);
//        if (dto.getTenantId() == null) {
//            context.add("tenantId", "Tenant ID is required");
//        }
        UUID categoryId = dto.getCategoryId();
        if (categoryId == null) {
            context.add("categoryId", "Category is required");
        } else {
            categoryRepository.findById(categoryId).ifPresentOrElse(
                    assessment::setCategory,
                    () -> context.add("categoryId", "Category not found")
            );
        }
        assessment.setStatus(AssessmentStatus.DRAFT);
        applyQuestionConfiguration(assessment, dto, context, true);
        clearNonQuestionConfiguration(assessment, dto, context);
    }

    @Override
    protected void beforeUpdate(
            Assessment assessment,
            AssessmentDTO dto,
            ValidationContext context
    ) {
        if (assessment.getTenantId() != null && dto.getTenantId() != null
                && !assessment.getTenantId().equals(dto.getTenantId())) {
            context.add("tenantId", "Tenant ID cannot be changed after it is assigned");
        }
        if (assessment.getSeriesId() == null) {
            assessment.setSeriesId(UUID.randomUUID());
            assessment.setVersionNumber(1);
        }
        if (assessment.getVersionNumber() == null) {
            assessment.setVersionNumber(1);
        }
        if (dto.getCategoryId() != null) {
            categoryRepository.findById(dto.getCategoryId())
                    .ifPresentOrElse(
                            assessment::setCategory,
                            () -> context.add("categoryId", "Category not found")
                    );
        }
        if (dto.getTitle() != null && dto.getTitle().isBlank()) {
            context.add("title", "Title must not be blank");
        }
        applyQuestionConfiguration(assessment, dto, context, false);
        clearNonQuestionConfiguration(assessment, dto, context);
    }

    private void clearNonQuestionConfiguration(Assessment assessment, AssessmentDTO dto,
                                               ValidationContext context) {
        List<AssessmentType> types = resolveContentTypes(assessment, dto, context);
        if (context.hasErrors() || types.stream().anyMatch(this::isQuestionBasedType)) {
            return;
        }

        assessment.setQuestionCount(null);
        assessment.setEasyCount(null);
        assessment.setMediumCount(null);
        assessment.setHardCount(null);
        dto.setQuestionCount(null);
        dto.setEasyCount(null);
        dto.setMediumCount(null);
        dto.setHardCount(null);
    }

    private void applyQuestionConfiguration(Assessment assessment, AssessmentDTO dto,
                                            ValidationContext context, boolean creating) {
        List<AssessmentType> types = resolveContentTypes(assessment, dto, context);
        boolean questionBased = types.stream().anyMatch(this::isQuestionBasedType);
        List<AssessmentBankDTO> requestedBanks = dto.getBanks();

        if (!questionBased) {
            Integer easyCount = dto.getEasyCount() != null
                    ? dto.getEasyCount() : assessment.getEasyCount();
            Integer mediumCount = dto.getMediumCount() != null
                    ? dto.getMediumCount() : assessment.getMediumCount();
            Integer hardCount = dto.getHardCount() != null
                    ? dto.getHardCount() : assessment.getHardCount();
            Integer questionCount = dto.getQuestionCount() != null
                    ? dto.getQuestionCount() : assessment.getQuestionCount();
            if (easyCount != null || mediumCount != null || hardCount != null) {
                if (!validCount(easyCount) || !validCount(mediumCount)
                        || !validCount(hardCount) || questionCount == null
                        || (long) easyCount + mediumCount + hardCount != questionCount) {
                    context.add("difficultyCount",
                            "Easy, medium and hard counts must be non-negative and total questionCount");
                }
            }
            if (requestedBanks != null) {
                if (!requestedBanks.isEmpty()) {
                    context.add("banks", "Question banks must match the assessment question type");
                } else if (!context.hasErrors()) {
                    assessment.getBanks().clear();
                }
            } else if (!assessment.getBanks().isEmpty()) {
                context.add("banks", "Clear question banks when changing to another assessment type");
            }
            return;
        }

        if (requestedBanks == null) {
            if (creating || assessment.getBanks().isEmpty()) {
                context.add("banks", "At least one question bank is required");
            } else {
                int total = assessment.getBanks().stream().mapToInt(link -> valueOrZero(link.getQuestionCount())).sum();
                int easy = assessment.getBanks().stream().mapToInt(link -> valueOrZero(link.getEasyCount())).sum();
                int medium = assessment.getBanks().stream().mapToInt(link -> valueOrZero(link.getMediumCount())).sum();
                int hard = assessment.getBanks().stream().mapToInt(link -> valueOrZero(link.getHardCount())).sum();
                if (total < 1 || total > 100 || easy + medium + hard != total) {
                    context.add("banks", "Saved bank question counts are invalid");
                } else {
                    setQuestionTotals(assessment, dto, total, easy, medium, hard);
                }
            }
            return;
        }
        if (requestedBanks.isEmpty()) {
            context.add("banks", "At least one question bank is required");
            return;
        }

        List<AssessmentBank> resolvedBanks = new ArrayList<>();
        Set<UUID> seenBankIds = new HashSet<>();
        int totalBankCount = 0;
        int totalEasy = 0;
        int totalMedium = 0;
        int totalHard = 0;
        for (int i = 0; i < requestedBanks.size(); i++) {
            AssessmentBankDTO requested = requestedBanks.get(i);
            if (requested == null || requested.getBankId() == null) {
                context.add("banks[" + i + "].bankId", "Question bank is required");
                continue;
            }
            if (!seenBankIds.add(requested.getBankId())) {
                context.add("banks[" + i + "].bankId", "Question bank is duplicated");
                continue;
            }
            Integer bankQuestionCount = requested.getQuestionCount();
            Integer bankEasy = requested.getEasyCount();
            Integer bankMedium = requested.getMediumCount();
            Integer bankHard = requested.getHardCount();
            if (!validCount(bankEasy) || !validCount(bankMedium) || !validCount(bankHard)) {
                context.add("banks[" + i + "]", "Bank difficulty counts must be non-negative");
                continue;
            }
            int configuredTotal = bankEasy + bankMedium + bankHard;
            if (bankQuestionCount == null) bankQuestionCount = configuredTotal;
            if (bankQuestionCount < 1 || bankQuestionCount > 100 || configuredTotal != bankQuestionCount) {
                context.add("banks[" + i + "].questionCount", "Question count must be at least 1");
                continue;
            }
            totalBankCount += bankQuestionCount;
            totalEasy += bankEasy;
            totalMedium += bankMedium;
            totalHard += bankHard;
            QuestionBank bank = questionBankRepository.findById(requested.getBankId()).orElse(null);
            if (bank == null || bank.getStatus() != QuestionBankStatus.PUBLISHED
                    || !canUsePublishedBank(bank, CurrentActor.require())) {
                context.add("banks[" + i + "].bankId", "Published question bank was not found");
                continue;
            }
            AssessmentType bankType = AssessmentType.valueOf(bank.getQuestionType().name());
            if (!types.contains(bankType)) {
                context.add("banks[" + i + "].bankId", "Question bank type must be included in assessment content types");
                continue;
            }
            AssessmentBank link = new AssessmentBank();
            link.setAssessment(assessment);
            link.setBank(bank);
            link.setQuestionCount(bankQuestionCount);
            link.setEasyCount(bankEasy);
            link.setMediumCount(bankMedium);
            link.setHardCount(bankHard);
            resolvedBanks.add(link);
        }
        if (totalBankCount < 1 || totalBankCount > 100 || totalEasy + totalMedium + totalHard != totalBankCount) {
            context.add("banks", "Bank difficulty counts must total between 1 and 100 questions");
        }
        if (!context.hasErrors()) {
            assessment.getBanks().removeIf(existing -> !seenBankIds.contains(existing.getBank().getId()));
            for (AssessmentBank resolved : resolvedBanks) {
                AssessmentBank existing = assessment.getBanks().stream()
                        .filter(link -> link.getBank().getId().equals(resolved.getBank().getId()))
                        .findFirst().orElse(null);
                if (existing == null) {
                    assessment.getBanks().add(resolved);
                } else {
                    existing.setQuestionCount(resolved.getQuestionCount());
                    existing.setEasyCount(resolved.getEasyCount());
                    existing.setMediumCount(resolved.getMediumCount());
                    existing.setHardCount(resolved.getHardCount());
                }
            }
            setQuestionTotals(assessment, dto, totalBankCount, totalEasy, totalMedium, totalHard);
        }
    }

    private void setQuestionTotals(Assessment assessment, AssessmentDTO dto,
                                   int total, int easy, int medium, int hard) {
        assessment.setQuestionCount(total);
        assessment.setEasyCount(easy);
        assessment.setMediumCount(medium);
        assessment.setHardCount(hard);
        dto.setQuestionCount(total);
        dto.setEasyCount(easy);
        dto.setMediumCount(medium);
        dto.setHardCount(hard);
    }

    private int valueOrZero(Integer value) {
        return value == null ? 0 : value;
    }

    private boolean canUsePublishedBank(QuestionBank bank, CurrentActor actor) {
        boolean admin = actor.roles().stream().anyMatch(role -> "ADMIN".equalsIgnoreCase(role));
        boolean teacher = actor.roles().stream().anyMatch(role -> "TEACHER".equalsIgnoreCase(role));
        boolean faLibrary = bank.isShared() || bank.getCreatedBy() == null;
        if (admin) return faLibrary;
        return teacher && (faLibrary || Objects.equals(bank.getCreatedBy(), actor.userId()));
    }

    private List<AssessmentType> resolveContentTypes(Assessment assessment, AssessmentDTO dto,
                                                      ValidationContext context) {
        List<AssessmentType> requestedTypes = dto.getContentTypes();
        List<AssessmentType> resolvedTypes;
        if (requestedTypes != null) {
            if (requestedTypes.isEmpty()) {
                context.add("contentTypes", "At least one assessment content type is required");
                return List.of();
            }
            LinkedHashSet<AssessmentType> uniqueTypes = new LinkedHashSet<>();
            for (int i = 0; i < requestedTypes.size(); i++) {
                AssessmentType requestedType = requestedTypes.get(i);
                if (requestedType == null || requestedType == AssessmentType.MIXED) {
                    context.add("contentTypes[" + i + "]", "Choose a supported content type");
                } else {
                    uniqueTypes.add(requestedType);
                }
            }
            resolvedTypes = new ArrayList<>(uniqueTypes);
        } else if (dto.getType() != null && dto.getType() != AssessmentType.MIXED) {
            resolvedTypes = List.of(dto.getType());
        } else if (assessment.getContentTypes() != null && !assessment.getContentTypes().isEmpty()) {
            resolvedTypes = new ArrayList<>(assessment.getContentTypes());
        } else if (assessment.getType() != null && assessment.getType() != AssessmentType.MIXED) {
            resolvedTypes = List.of(assessment.getType());
        } else {
            context.add("contentTypes", "Content types are required when assessment type is MIXED");
            return List.of();
        }

        if (resolvedTypes.isEmpty()) {
            return List.of();
        }
        AssessmentType summaryType = resolvedTypes.size() == 1 ? resolvedTypes.getFirst() : AssessmentType.MIXED;
        dto.setContentTypes(resolvedTypes);
        dto.setType(summaryType);
        assessment.setContentTypes(new ArrayList<>(resolvedTypes));
        assessment.setType(summaryType);
        return resolvedTypes;
    }

    private boolean isQuestionBasedType(AssessmentType type) {
        return type == AssessmentType.QUIZ || type == AssessmentType.ESSAY || type == AssessmentType.CODING;
    }

    private boolean validCount(Integer count) {
        return count != null && count >= 0;
    }

    @Override
    protected void beforeDelete(Assessment assessment) {
        if (assessment.getStatus() != AssessmentStatus.DRAFT) {
            throw new AssessmentConflictException("Only draft assessment versions can be deleted");
        }
    }
    private void copyPolicyLink(Assessment source, Assessment target) {
        assessmentPolicyRepository.findByAssessment_Id(source.getId())
                .ifPresent(existing -> {
                    AssessmentPolicy copied = new AssessmentPolicy();
                    copied.setAssessment(target);
                    copied.setPolicyVersion(existing.getPolicyVersion());

                    assessmentPolicyRepository.saveAndFlush(copied);
                });
    }
}
