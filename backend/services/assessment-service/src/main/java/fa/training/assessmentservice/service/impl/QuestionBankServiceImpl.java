package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.base.crud.service.BaseCrudServiceImpl;
import fa.training.assessmentservice.base.crud.spec.AutoSpecBuilder;
import fa.training.assessmentservice.base.crud.validation.ValidationContext;
import fa.training.assessmentservice.domain.*;
import fa.training.assessmentservice.dto.*;
import fa.training.assessmentservice.dto.QuestionDtos.VersionCommand;
import fa.training.assessmentservice.dto.QuestionDtos.FieldError;
import fa.training.assessmentservice.enums.QuestionEnums.CatalogStatus;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionStatus;
import fa.training.assessmentservice.enums.QuestionBankStatus;
import fa.training.assessmentservice.exception.*;
import fa.training.assessmentservice.mapper.QuestionBankMapper;
import fa.training.assessmentservice.helper.QuestionRules;
import fa.training.assessmentservice.repository.*;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.service.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

import static fa.training.assessmentservice.helper.QuestionRules.*;

@Service
@Transactional
public class QuestionBankServiceImpl extends BaseCrudServiceImpl<QuestionBank, UUID, QuestionBankDTO, QuestionBankFilter>
        implements QuestionBankService {
    private final QuestionBankRepository repository;
    private final QuestionBankMapper mapper;
    private final QuestionRules rules;
    private final TagRepository tags;
    private final QuestionRepository questions;

    public QuestionBankServiceImpl(AutoSpecBuilder specs, QuestionBankRepository repository, QuestionBankMapper mapper,
                                   QuestionRules rules, TagRepository tags, QuestionRepository questions) {
        super(specs);
        this.repository = repository;
        this.mapper = mapper;
        this.rules = rules;
        this.tags = tags;
        this.questions = questions;
    }

    @Override
    protected QuestionBankRepository getRepository() {
        return repository;
    }

    @Override
    protected QuestionBankMapper getMapper() {
        return mapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"name"};
    }

    @Override
    public Page<QuestionBankDTO> getAll(Pageable pageable, String search, QuestionBankFilter filter) {
        return getVisible(pageable, search, filter);
    }

    @Override
    public Page<QuestionBankDTO> getVisible(Pageable pageable, String search, QuestionBankFilter filter) {
        var actor = CurrentActor.require();
        Specification<QuestionBank> spec = visibilityFor(actor);
        spec = spec.and((root, query, cb) -> cb.notEqual(root.get("status"), QuestionBankStatus.DELETED));
        if (filter != null && filter.getLibraryScope() != null && !filter.getLibraryScope().isBlank()) {
            spec = spec.and(libraryScopeFor(actor, filter.getLibraryScope()));
        }
        var filterSpec = autoSpecBuilder.<QuestionBank, QuestionBankFilter>build(filter);
        if (filterSpec != null) spec = spec.and(filterSpec);
        if (filter != null && filter.getQuestionTypes() != null && !filter.getQuestionTypes().isEmpty()) {
            spec = spec.and((root, query, cb) -> root.get("questionType").in(filter.getQuestionTypes()));
        }
        if (filter != null && Boolean.TRUE.equals(filter.getExcludeCoding())) {
            spec = spec.and((root, query, cb) -> cb.notEqual(root.get("questionType"), QuestionType.CODING));
        }
        if (search != null && !search.isBlank()) {
            var pattern = "%" + search.strip().toLowerCase(Locale.ROOT) + "%";
            var searchSpec = (Specification<QuestionBank>) (root, query, cb) ->
                    cb.like(cb.lower(root.get("name")), pattern);
            spec = spec.and(searchSpec);
        }
        var bankPage = repository.findAll(spec, page(pageable));
        var responsePage = bankPage.map(mapper::toResponse);
        if (!bankPage.isEmpty()) {
            var counts = new HashMap<UUID, Long>();
            bankPage.getContent().forEach(bank -> counts.put(bank.getId(), 0L));
            questions.countQuestionsByBankIds(counts.keySet(), QuestionStatus.ACTIVE)
                    .forEach(row -> counts.put(row.getBankId(), row.getQuestionCount()));
            responsePage.forEach(dto -> dto.setQuestionCount(counts.getOrDefault(dto.getId(), 0L)));
        }
        return responsePage;
    }

    @Override
    public boolean isTitleAvailable(String title, UUID excludeId) {
        if (title == null || title.isBlank())
            throw invalid("Question bank title is required", List.of(new FieldError("title", "required", "Enter a question bank title")));
        var normalizedName = normalizeBankName(title);
        if (normalizedName.length() > 200)
            throw invalid("Question bank title is too long", List.of(new FieldError("title", "size", "Title must not exceed 200 characters")));
        return excludeId == null
                ? !repository.existsByNormalizedNameAndStatusNot(normalizedName, QuestionBankStatus.DELETED)
                : !repository.existsByNormalizedNameAndIdNotAndStatusNot(normalizedName, excludeId, QuestionBankStatus.DELETED);
    }

    @Override
    public QuestionBankDTO getById(UUID id) {
        var bank = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Question bank not found"));
        if (!canView(bank, CurrentActor.require()))
            throw new ResourceNotFoundException("Question bank not found");
        return mapper.toResponse(bank);
    }

    @Override
    protected void beforeCreate(QuestionBank entity, QuestionBankDTO request, ValidationContext validation) {
        if (request.getName() == null || request.getName().isBlank()) validation.add("name", "Name is required");
        validation.throwIfErrors();
        var displayName = request.getName().strip();
        var normalizedName = normalizeBankName(displayName);
        if (repository.existsByNormalizedNameAndStatusNot(normalizedName, QuestionBankStatus.DELETED))
            validation.add("name", "A question bank with this title already exists");
        validation.throwIfErrors();
        var questionType = request.getQuestionType() == null ? QuestionType.QUIZ : request.getQuestionType();
        entity.setName(displayName);
        entity.setNormalizedName(normalizedName);
        entity.setQuestionType(questionType);
        var actor = CurrentActor.require();
        entity.setCreatedBy(actor.requireUserId());
        entity.setShared(hasRole(actor, "ADMIN"));
        request.setQuestionType(questionType);
        entity.setTags(resolveTags(request.getTagIds()));
    }

    @Override
    protected void beforeUpdate(QuestionBank entity, QuestionBankDTO request, ValidationContext validation) {
        requireManage(entity, CurrentActor.require());
        if (entity.getStatus() != QuestionBankStatus.DRAFT)
            throw new BadRequestException("Move the published Question Bank to Draft before editing it");
        rules.version(request.getExpectedLockVersion(), entity.getLockVersion());
        if (request.getQuestionType() != null && request.getQuestionType() != entity.getQuestionType())
            validation.add("questionType", "Question bank type cannot be changed after creation");
        if (request.getName() == null) request.setName(entity.getName());
        if (request.getName().isBlank()) validation.add("name", "Name is required");
        request.setName(request.getName().strip());
        var normalizedName = normalizeBankName(request.getName());
        if (repository.existsByNormalizedNameAndIdNotAndStatusNot(normalizedName, entity.getId(), QuestionBankStatus.DELETED))
            validation.add("name", "A question bank with this title already exists");
        entity.setName(request.getName());
        entity.setNormalizedName(normalizedName);
        if (request.getTagIds() != null) entity.setTags(resolveTags(request.getTagIds()));
    }

    @Override
    public void delete(UUID id) {
        var entity = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Question bank not found"));
        requireManage(entity, CurrentActor.require());
        if (entity.getStatus() != QuestionBankStatus.ARCHIVED)
            throw new BadRequestException("Only Archived Question Banks can be deleted");
        entity.setStatus(QuestionBankStatus.DELETED);
        repository.save(entity);
    }

    @Override
    public QuestionBankDTO archive(UUID id, VersionCommand command) {
        var entity = repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Question bank not found"));
        requireManage(entity, CurrentActor.require());
        if (entity.getStatus() == QuestionBankStatus.DELETED)
            throw new BadRequestException("Deleted Question Banks cannot be archived");
        rules.version(command.expectedLockVersion(), entity.getLockVersion());
        entity.setStatus(QuestionBankStatus.ARCHIVED);
        return mapper.toResponse(repository.saveAndFlush(entity));
    }

    @Override
    public QuestionBankDTO restore(UUID id, VersionCommand command) {
        var entity = repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Question bank not found"));
        requireManage(entity, CurrentActor.require());
        rules.version(command.expectedLockVersion(), entity.getLockVersion());
        if (entity.getStatus() != QuestionBankStatus.ARCHIVED)
            throw new BadRequestException("Only Archived Question Banks can be restored");
        if (questions.countByBank_IdAndStatus(entity.getId(), QuestionStatus.ACTIVE) == 0)
            throw invalid("Add at least one active question before restoring this Question Bank");
        entity.setStatus(QuestionBankStatus.PUBLISHED);
        return mapper.toResponse(repository.saveAndFlush(entity));
    }

    @Override
    public QuestionBankDTO publish(UUID id, VersionCommand command) {
        var entity = repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Question bank not found"));
        requireManage(entity, CurrentActor.require());
        rules.version(command.expectedLockVersion(), entity.getLockVersion());
        if (entity.getStatus() != QuestionBankStatus.DRAFT)
            throw new BadRequestException("Only Draft Question Banks can be published");
        if (questions.countByBank_IdAndStatus(entity.getId(), QuestionStatus.ACTIVE) == 0)
            throw invalid("Add at least one active question before publishing this Question Bank");
        entity.setStatus(QuestionBankStatus.PUBLISHED);
        return mapper.toResponse(repository.saveAndFlush(entity));
    }

    @Override
    public QuestionBankDTO moveToDraft(UUID id, VersionCommand command) {
        var entity = repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Question bank not found"));
        requireManage(entity, CurrentActor.require());
        rules.version(command.expectedLockVersion(), entity.getLockVersion());
        if (entity.getStatus() != QuestionBankStatus.PUBLISHED)
            throw new BadRequestException("Only Published Question Banks can be moved to Draft");
        entity.setStatus(QuestionBankStatus.DRAFT);
        return mapper.toResponse(repository.saveAndFlush(entity));
    }

    private Set<Tag> resolveTags(Set<UUID> tagIds) {
        if (tagIds == null || tagIds.isEmpty()) return new HashSet<>();
        var found = tags.findAllByIdIn(tagIds);
        if (found.size() != tagIds.size()) throw invalid("One or more tags were not found");
        if (found.stream().anyMatch(tag -> tag.getStatus() != CatalogStatus.ACTIVE
                || tag.getGroup().getStatus() != CatalogStatus.ACTIVE))
            throw invalid("Archived tags cannot be assigned to a question bank");
        return new HashSet<>(found);
    }

    private Specification<QuestionBank> visibilityFor(CurrentActor actor) {
        if (hasRole(actor, "ADMIN")) return faLibrary();
        if (hasRole(actor, "TEACHER")) {
            return (root, query, cb) -> cb.or(
                    cb.and(faLibraryPredicate(root, cb), root.get("status").in(QuestionBankStatus.PUBLISHED, QuestionBankStatus.ARCHIVED)),
                    cb.and(cb.isFalse(root.get("shared")), cb.equal(root.get("createdBy"), actor.requireUserId())));
        }
        if (hasRole(actor, "STUDENT")) {
            return (root, query, cb) -> cb.or(
                    cb.and(faLibraryPredicate(root, cb), root.get("status").in(QuestionBankStatus.PUBLISHED, QuestionBankStatus.ARCHIVED)));
        }
        return (root, query, cb) -> cb.equal(root.get("createdBy"), actor.requireUserId());
    }

    private Specification<QuestionBank> libraryScopeFor(CurrentActor actor, String scope) {
        if ("FA".equalsIgnoreCase(scope)) {
            if (hasRole(actor, "ADMIN")) return faLibrary();
            if (hasRole(actor, "TEACHER") || hasRole(actor, "STUDENT")) return publishedFaLibrary();
            return (root, query, cb) -> cb.disjunction();
        }
        if ("MY".equalsIgnoreCase(scope)) {
            if (hasRole(actor, "TEACHER")) {
                return (root, query, cb) -> cb.and(
                        cb.isFalse(root.get("shared")),
                        cb.equal(root.get("createdBy"), actor.requireUserId()));
            }
            return (root, query, cb) -> cb.disjunction();
        }
        throw invalid("Unknown question bank library scope");
    }

    private Specification<QuestionBank> faLibrary() {
        return (root, query, cb) -> faLibraryPredicate(root, cb);
    }

    private Specification<QuestionBank> publishedFaLibrary() {
        return (root, query, cb) -> cb.and(
                faLibraryPredicate(root, cb),
                cb.equal(root.get("status"), QuestionBankStatus.PUBLISHED));
    }

    private jakarta.persistence.criteria.Predicate faLibraryPredicate(
            jakarta.persistence.criteria.Root<QuestionBank> root,
            jakarta.persistence.criteria.CriteriaBuilder cb) {
        return cb.or(cb.isTrue(root.get("shared")), cb.isNull(root.get("createdBy")));
    }

    private boolean canView(QuestionBank bank, CurrentActor actor) {
        boolean faLibrary = bank.isShared() || bank.getCreatedBy() == null;
        if (hasRole(actor, "ADMIN")) return faLibrary;
        if (hasRole(actor, "TEACHER")) return (!faLibrary && Objects.equals(bank.getCreatedBy(), actor.requireUserId()))
                || (faLibrary && (bank.getStatus() == QuestionBankStatus.PUBLISHED || bank.getStatus() == QuestionBankStatus.ARCHIVED));
        if (hasRole(actor, "STUDENT")) return faLibrary && bank.getStatus() == QuestionBankStatus.PUBLISHED;
        return false;
    }

    private void requireManage(QuestionBank bank, CurrentActor actor) {
        boolean canManage = hasRole(actor, "ADMIN")
                ? bank.isShared() || bank.getCreatedBy() == null
                : hasRole(actor, "TEACHER") && !bank.isShared()
                        && Objects.equals(bank.getCreatedBy(), actor.requireUserId());
        if (!canManage || bank.getStatus() == QuestionBankStatus.DELETED)
            throw new ResourceNotFoundException("Question bank not found");
    }

    private boolean hasRole(CurrentActor actor, String role) {
        return actor.roles().stream().anyMatch(value -> role.equalsIgnoreCase(value));
    }

    private String normalizeBankName(String value) {
        return value.strip().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }
}
