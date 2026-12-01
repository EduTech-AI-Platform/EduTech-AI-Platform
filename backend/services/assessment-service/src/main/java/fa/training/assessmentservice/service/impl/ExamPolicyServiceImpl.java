package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.base.crud.domain.BaseCrudRepository;
import fa.training.assessmentservice.base.crud.dto.OnCreate;
import fa.training.assessmentservice.base.crud.dto.OnUpdate;
import fa.training.assessmentservice.base.crud.mapper.BaseCrudMapper;
import fa.training.assessmentservice.base.crud.service.BaseCrudServiceImpl;
import fa.training.assessmentservice.base.crud.spec.AutoSpecBuilder;
import fa.training.assessmentservice.base.crud.validation.ValidationContext;
import fa.training.assessmentservice.domain.ExamPolicy;
import fa.training.assessmentservice.domain.ExamPolicyRule;
import fa.training.assessmentservice.domain.ExamPolicyVersion;
import fa.training.assessmentservice.dto.ExamPolicyDTO;
import fa.training.assessmentservice.dto.AttemptLimitConfig;
import fa.training.assessmentservice.dto.LateEntryConfig;
import fa.training.assessmentservice.dto.PolicyFilter;
import fa.training.assessmentservice.dto.request.PolicyRuleRequest;
import fa.training.assessmentservice.dto.response.PolicyVersionResponse;
import fa.training.assessmentservice.dto.ReleaseSetting;
import fa.training.assessmentservice.dto.request.VersionMutationRequest;
import fa.training.assessmentservice.dto.ViolationHandlingConfig;
import fa.training.assessmentservice.dto.ScoringConfig;
import fa.training.assessmentservice.dto.request.VersionTokenRequest;
import fa.training.assessmentservice.dto.RubricVersionDTO;
import fa.training.assessmentservice.helper.RubricScoreValidator;
import fa.training.assessmentservice.helper.PolicyConfigurationMatcher;
import fa.training.assessmentservice.dto.PolicyMatchRequest;
import fa.training.assessmentservice.service.RubricService;
import fa.training.assessmentservice.enums.LateEntryMode;
import fa.training.assessmentservice.enums.PolicyRuleType;
import fa.training.assessmentservice.enums.PolicyStatus;
import fa.training.assessmentservice.enums.PolicyOwnerScope;
import fa.training.assessmentservice.enums.PolicyVersionState;
import fa.training.assessmentservice.enums.ReleaseMode;
import fa.training.assessmentservice.exception.AssessmentConflictException;
import fa.training.assessmentservice.exception.ResourceNotFoundException;
import fa.training.assessmentservice.mapper.ExamPolicyMapper;
import fa.training.assessmentservice.repository.ExamPolicyRepository;
import fa.training.assessmentservice.repository.ExamPolicyRuleRepository;
import fa.training.assessmentservice.repository.ExamPolicyVersionRepository;
import fa.training.assessmentservice.service.ExamPolicyService;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import lombok.extern.slf4j.Slf4j;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
@Slf4j
public class ExamPolicyServiceImpl
        extends BaseCrudServiceImpl<
        ExamPolicy,
        UUID,
        ExamPolicyDTO,
        PolicyFilter>
        implements ExamPolicyService {

    private final ExamPolicyRepository policyRepository;
    private final ExamPolicyMapper policyMapper;
    private final Validator validator;
    private final ExamPolicyVersionRepository versionRepository;
    private final ObjectMapper objectMapper;
    private final ExamPolicyRuleRepository ruleRepository;
    private final EntityManager entityManager;
    private final RubricService rubricService;
    private final RubricScoreValidator rubricScoreValidator;
    private final PolicyConfigurationMatcher configurationMatcher;

    public ExamPolicyServiceImpl(
            AutoSpecBuilder autoSpecBuilder,
            ExamPolicyRepository policyRepository,
            ExamPolicyMapper policyMapper,
            Validator validator,
            ExamPolicyVersionRepository versionRepository,
            ObjectMapper objectMapper,
            ExamPolicyRuleRepository ruleRepository,
            EntityManager entityManager,
            RubricService rubricService,
            RubricScoreValidator rubricScoreValidator,
            PolicyConfigurationMatcher configurationMatcher
    ) {
        super(autoSpecBuilder);
        this.policyRepository = policyRepository;
        this.policyMapper = policyMapper;
        this.validator = validator;
        this.versionRepository = versionRepository;
        this.objectMapper = objectMapper;
        this.ruleRepository = ruleRepository;
        this.entityManager = entityManager;
        this.rubricService = rubricService;
        this.rubricScoreValidator = rubricScoreValidator;
        this.configurationMatcher = configurationMatcher;
    }

    @Override
    protected BaseCrudRepository<ExamPolicy, UUID> getRepository() {
        return policyRepository;
    }

    @Override
    protected BaseCrudMapper<ExamPolicy, ExamPolicyDTO> getMapper() {
        return policyMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"name"};
    }

    @Override
    protected void beforeCreate(
            ExamPolicy policy,
            ExamPolicyDTO dto,
            ValidationContext context
    ) {
        for (ConstraintViolation<ExamPolicyDTO> violation : validator.validate(dto, OnCreate.class)) {
            context.add(violation.getPropertyPath().toString(), violation.getMessage());
        }

        policy.setStatus(PolicyStatus.ACTIVE);
        validateNewRules(ruleRequest(0L, dto.getRules()));
        validateScoring(policy.getTenantId(), dto.getRules());
        context.throwIfErrors();
        rejectDuplicate(policy.getTenantId(), policy.getOwnerScope(), dto.getRules(), null, dto.isAllowDuplicate());
    }

    @Override
    protected void afterCreate(ExamPolicy policy, ExamPolicyDTO dto) {
        ExamPolicyVersion draft = newDraft(policy, 1, 1);
        saveRules(draft, dto.getRules());
        log.info("Created policy {} with initial draft {}", policy.getId(), draft.getId());
    }

    @Override
    @Transactional
    public ExamPolicyDTO create(ExamPolicyDTO request) {
        return withConfiguration(super.create(request));
    }

    @Override
    @Transactional
    public ExamPolicyDTO getById(UUID id) {
        ExamPolicy policy = policyRepository.findPolicyById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Policy not found"));
        if (policy.getStatus() == PolicyStatus.ARCHIVED) {
            throw new ResourceNotFoundException("Policy not found");
        }
        return withConfiguration(super.getById(id));
    }

    private ExamPolicyDTO withConfiguration(ExamPolicyDTO response) {
        versionRepository.findFirstByPolicy_IdOrderByRevisionNumberDesc(response.getId())
                .ifPresent(version -> response.setConfiguration(policyMapper.toVersionResponse(version)));
        return response;
    }

    @Override
    public Page<ExamPolicyDTO> getAll(
            Pageable pageable,
            String search,
            PolicyFilter filter
    ) {
        return getByStatus(pageable, search, filter, PolicyStatus.ACTIVE);
    }

    @Override
    public Page<ExamPolicyDTO> getArchived(Pageable pageable, String search, PolicyFilter filter) {
        return getByStatus(pageable, search, filter, PolicyStatus.ARCHIVED);
    }

    private Page<ExamPolicyDTO> getByStatus(Pageable pageable, String search, PolicyFilter filter, PolicyStatus status) {
        Specification<ExamPolicy> spec = Specification.unrestricted();

        Specification<ExamPolicy> filterSpec = autoSpecBuilder.build(filter);

        if (filterSpec != null) {
            spec = spec.and(filterSpec);
        }

        spec = spec.and((root, query, cb) -> cb.equal(root.get("status"), status));

        if (search != null && !search.isBlank()) {
            String keyword = "%" + search.toLowerCase(Locale.ROOT) + "%";

            spec = spec.and((root, query, cb) ->
                    cb.like(cb.lower(root.get("name")), keyword)
            );
        }

        return policyRepository.findAll(spec, pageable)
                .map(policyMapper::toResponse);
    }

    @Override
    protected void beforeUpdate(
            ExamPolicy policy,
            ExamPolicyDTO dto,
            ValidationContext context
    ) {
        if (policy.getStatus() == PolicyStatus.ARCHIVED) {
            throw new AssessmentConflictException("Archived policies cannot be edited");
        }
        if (dto.getRules() != null) {
            context.add("rules", "Update rules through the policy version endpoint");
        }
        for (ConstraintViolation<ExamPolicyDTO> violation : validator.validate(dto, OnUpdate.class)) {
            context.add(violation.getPropertyPath().toString(), violation.getMessage());
        }

        if (context.hasErrors()) {
            return;
        }

        Integer expectedVersion = dto.getExpectedVersion();

        if (expectedVersion.intValue() != policy.getVersion()) {
            throw new ObjectOptimisticLockingFailureException(
                    ExamPolicy.class,
                    policy.getId()
            );
        }
    }
    @Override
    public void delete(UUID id) {
        throw new AssessmentConflictException("Policies cannot be deleted; archive the policy instead");
    }

    @Override
    @Transactional
    public ExamPolicyDTO changeStatus(UUID id, PolicyStatus status, VersionTokenRequest request) {
        ValidationContext context = new ValidationContext();
        if (request == null) {
            context.add("request", "Request is required");
        } else {
            validator.validate(request).forEach(error -> context.add(error.getPropertyPath().toString(), error.getMessage()));
        }
        context.throwIfErrors();
        ExamPolicy policy = policyRepository.findPolicyById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Policy not found"));
        if (request.getExpectedVersion() != policy.getVersion()) {
            throw new ObjectOptimisticLockingFailureException(ExamPolicy.class, id);
        }
        if (policy.getStatus() != status) {
            policy.setStatus(status);
            policyRepository.saveAndFlush(policy);
        }
        return withConfiguration(policyMapper.toResponse(policy));
    }

    @Override
    public void validateScoring(Long tenantId, List<PolicyRuleRequest> rules) {
        ValidationContext context = new ValidationContext();
        for (PolicyRuleRequest rule : rules) {
            if (rule.getType() != PolicyRuleType.SCORING) continue;
            ScoringConfig config = objectMapper.treeToValue(rule.getConfig(), ScoringConfig.class);
            RubricVersionDTO rubric = rubricService.getVersion(config.getRubricId(), config.getVersionNumber());
            if (tenantId == null || !tenantId.equals(rubric.getTenantId())) {
                context.add("rules.SCORING.rubricId", "Policy and rubric must belong to the same tenant");
            } else {
                rubricScoreValidator.validate(rubric.getCriteria(), context);
            }
        }
        context.throwIfErrors();
    }

    @Override
    @Transactional
    public ExamPolicyDTO updateVersion(
            UUID policyVersionId, VersionMutationRequest request
    ) {
        validateNewRules(request);
        UUID policyId = versionRepository.findPolicyIdByVersionId(policyVersionId)
                .orElseThrow(() -> new ResourceNotFoundException("Policy version not found"));
        ExamPolicy policy = policyRepository.findPolicyById(policyId)
                .orElseThrow(() -> new ResourceNotFoundException("Policy not found"));
        if (policy.getStatus() != PolicyStatus.ACTIVE) {
            throw new AssessmentConflictException("Cannot edit configuration for an archived policy");
        }
        validateScoring(policy.getTenantId(), request.getRules());

        ExamPolicyVersion current = versionRepository.findFirstByPolicy_IdOrderByRevisionNumberDesc(policyId)
                .orElseThrow(() -> new ResourceNotFoundException("Policy version not found"));
        // Version identity is checked too: a new draft may restart the optimistic token at zero.
        if (!current.getId().equals(policyVersionId)) {
            throw new AssessmentConflictException("A newer policy version exists; reload and edit that version");
        }
        if (request.getExpectedVersion().longValue() != current.getVersion()) {
            throw new ObjectOptimisticLockingFailureException(ExamPolicyVersion.class, current.getId());
        }

        if (current.getState() == PolicyVersionState.DRAFT) {
            rejectDuplicate(policy.getTenantId(), policy.getOwnerScope(), request.getRules(), policyId, request.isAllowDuplicate());
            replaceRules(current, request.getRules());
            ExamPolicyDTO response = policyMapper.toResponse(policy);
            response.setConfiguration(policyMapper.toVersionResponse(current));
            return response;
        }
        if (current.getState() != PolicyVersionState.SEALED) {
            throw new AssessmentConflictException("Policy version must be DRAFT or SEALED");
        }

        ExamPolicyDTO copy = new ExamPolicyDTO();
        copy.setTenantId(policy.getTenantId());
        copy.setOwnerScope(request.getOwnerScope() == null ? policy.getOwnerScope() : request.getOwnerScope());
        copy.setName(request.getName());
        copy.setDescription(request.getDescription() == null ? policy.getDescription() : request.getDescription());
        copy.setRules(request.getRules());
        copy.setAllowDuplicate(request.isAllowDuplicate());
        // Creating a separate Policy keeps every previously assigned configuration immutable.
        return create(copy);
    }

    @Override
    @Transactional
    public List<ExamPolicyDTO> findMatches(PolicyMatchRequest request) {
        ValidationContext context = new ValidationContext();
        if (request == null) {
            context.add("request", "Request is required");
        } else {
            validator.validate(request).forEach(error -> context.add(error.getPropertyPath().toString(), error.getMessage()));
        }
        context.throwIfErrors();
        validateNewRules(ruleRequest(0, request.getRules()));
        validateScoring(request.getTenantId(), request.getRules());
        return matchingConfigurations(request.getTenantId(), request.getOwnerScope(), request.getRules(), request.getExcludedPolicyId());
    }

    private List<ExamPolicyDTO> matchingConfigurations(Long tenantId, PolicyOwnerScope scope,
                                                      List<PolicyRuleRequest> rules, UUID excludedPolicyId) {
        return versionRepository.findMatchingCandidates(tenantId, scope).stream()
                .filter(version -> !version.getPolicy().getId().equals(excludedPolicyId))
                .filter(version -> configurationMatcher.matches(rules, version))
                .map(version -> {
                    ExamPolicyDTO response = policyMapper.toResponse(version.getPolicy());
                    response.setConfiguration(policyMapper.toVersionResponse(version));
                    return response;
                }).toList();
    }

    private void rejectDuplicate(Long tenantId, PolicyOwnerScope scope,
                                 List<PolicyRuleRequest> rules, UUID excludedPolicyId, boolean allowDuplicate) {
        if (allowDuplicate) return;
        if (!matchingConfigurations(tenantId, scope, rules, excludedPolicyId).isEmpty()) {
            throw new AssessmentConflictException("An equivalent Policy already exists; reuse it or confirm allowDuplicate");
        }
    }

    private ExamPolicyVersion newDraft(ExamPolicy policy, int revisionNumber, int configSchemaVersion) {
        ExamPolicyVersion draft = new ExamPolicyVersion();
        draft.setPolicy(policy);
        draft.setRevisionNumber(revisionNumber);
        draft.setConfigSchemaVersion(configSchemaVersion);
        draft.setState(PolicyVersionState.DRAFT);
        return versionRepository.saveAndFlush(draft);
    }

    private void replaceRules(ExamPolicyVersion draft, List<PolicyRuleRequest> rules) {
        // Child changes alone do not reliably increment the parent's @Version.
        entityManager.lock(draft, LockModeType.PESSIMISTIC_FORCE_INCREMENT);

        List<ExamPolicyRule> previousRules = new ArrayList<>(draft.getRules());
        ruleRepository.deleteAll(previousRules);
        ruleRepository.flush();
        draft.getRules().clear();

        saveRules(draft, rules);
        entityManager.flush();
    }

    private void saveRules(ExamPolicyVersion draft, List<PolicyRuleRequest> rules) {
        List<ExamPolicyRule> replacements = new ArrayList<>();
        for (PolicyRuleRequest request : rules) {
            ExamPolicyRule rule = new ExamPolicyRule();
            rule.setPolicyVersion(draft);
            rule.setType(request.getType());
            JsonNode config = request.getConfig();
            rule.setConfigJson(config == null || config.isNull()
                    ? null : objectMapper.writeValueAsString(config));
            replacements.add(rule);
        }
        ruleRepository.saveAll(replacements);
        ruleRepository.flush();
        draft.getRules().addAll(replacements);
    }

    private VersionMutationRequest ruleRequest(long expectedVersion, List<PolicyRuleRequest> rules) {
        VersionMutationRequest request = new VersionMutationRequest();
        request.setExpectedVersion(expectedVersion);
        request.setRules(rules);
        return request;
    }

    private void validateNewRules(VersionMutationRequest request) {
        validateRules(request);
        ValidationContext context = new ValidationContext();
        for (int index = 0; index < request.getRules().size(); index++) {
            if (request.getRules().get(index).getType() == PolicyRuleType.MONITOR_TAB_SWITCH) {
                context.add("rules[" + index + "].type",
                        "Tab-switch monitoring is configured through MonitoringConfig, not Exam Policy");
            }
        }
        context.throwIfErrors();
    }

    @Override
    public void validateRules(VersionMutationRequest request) {
        ValidationContext context = new ValidationContext();

        validateDraftRules(request, context);

        context.throwIfErrors();
    }

    private void validateDraftRules(VersionMutationRequest request, ValidationContext context) {
        if (request == null) {
            context.add("request", "Request is required");
            return;
        }
        for (ConstraintViolation<VersionMutationRequest> violation : validator.validate(request)) {
            context.add(violation.getPropertyPath().toString(), violation.getMessage());
        }
        if (context.hasErrors()) {
            return;
        }

        Set<PolicyRuleType> selectedTypes = new HashSet<>();
        for (int index = 0; index < request.getRules().size(); index++) {
            PolicyRuleRequest rule = request.getRules().get(index);
            String field = "rules[" + index + "]";
            JsonNode config = rule.getConfig();
            if (!selectedTypes.add(rule.getType())) {
                context.add(field + ".type", "Duplicate rule type");
            }

            switch (rule.getType()) {
                case RANDOMIZE_QUESTIONS, RANDOMIZE_OPTIONS,
                     REQUIRE_FULLSCREEN, MONITOR_TAB_SWITCH -> {
                    if (config != null && !config.isNull()) {
                        context.add(field + ".config", "This rule does not accept configuration");
                    }
                }
                default -> {
                    if (config == null || !config.isObject()) {
                        context.add(field + ".config", "Configuration must be a JSON object");
                    } else {
                        validateRuleConfig(rule, field + ".config", context);
                    }
                }
            }
        }
    }

    private void validateRuleConfig(PolicyRuleRequest rule, String field, ValidationContext context) {
        JsonNode config = rule.getConfig();
        Set<String> allowedFields = switch (rule.getType()) {
            case SCORING -> Set.of("rubricId", "versionNumber");
            case ATTEMPT_LIMIT -> Set.of("maxAttempts");
            case LATE_ENTRY -> Set.of("mode", "graceMinutes");
            case HANDLE_VIOLATION -> Set.of("action", "threshold");
            case SCORE_VISIBILITY, ANSWER_VISIBILITY -> Set.of("mode", "releaseAt");
            default -> Set.of();
        };
        boolean invalidShape = false;
        for (String property : config.propertyNames()) {
            if (!allowedFields.contains(property)) {
                context.add(field + "." + property, "Unknown configuration field");
                invalidShape = true;
            }
        }

        String enumField = rule.getType() == PolicyRuleType.HANDLE_VIOLATION ? "action" : "mode";
        JsonNode enumValue = config.get(enumField);
        if (enumValue != null && !enumValue.isNull() && !enumValue.isTextual()) {
            context.add(field + "." + enumField, "Value must be an enum name");
            invalidShape = true;
        }
        if (rule.getType() == PolicyRuleType.ATTEMPT_LIMIT
                || rule.getType() == PolicyRuleType.LATE_ENTRY
                || rule.getType() == PolicyRuleType.HANDLE_VIOLATION) {
            String numberField = switch (rule.getType()) {
                case ATTEMPT_LIMIT -> "maxAttempts";
                case LATE_ENTRY -> "graceMinutes";
                default -> "threshold";
            };
            JsonNode number = config.get(numberField);
            if (number != null && !number.isNull()
                    && (!number.isIntegralNumber() || !number.canConvertToInt())) {
                context.add(field + "." + numberField, "Value must be a 32-bit integer");
                invalidShape = true;
            }
        }
        JsonNode releaseAt = config.get("releaseAt");
        if (releaseAt != null && !releaseAt.isNull() && !releaseAt.isTextual()) {
            context.add(field + ".releaseAt", "Release time must be an ISO UTC timestamp string");
            invalidShape = true;
        }
        if (invalidShape) {
            return;
        }

        try {
            switch (rule.getType()) {
                case SCORING -> {
                    JsonNode version = config.get("versionNumber");
                    if (version != null && (!version.isIntegralNumber() || !version.canConvertToInt())) {
                        context.add(field + ".versionNumber", "Value must be a 32-bit integer");
                    } else {
                        ScoringConfig value = objectMapper.treeToValue(config, ScoringConfig.class);
                        validateConfigValue(value, field, context);
                    }
                }
                case ATTEMPT_LIMIT -> {
                    AttemptLimitConfig value = objectMapper.treeToValue(config, AttemptLimitConfig.class);
                    validateConfigValue(value, field, context);
                }
                case LATE_ENTRY -> {
                    LateEntryConfig value = objectMapper.treeToValue(config, LateEntryConfig.class);
                    validateConfigValue(value, field, context);
                    if (value.getMode() == LateEntryMode.GRACE_PERIOD && value.getGraceMinutes() == null) {
                        context.add(field + ".graceMinutes", "Grace minutes are required for GRACE_PERIOD");
                    }
                    if (value.getMode() == LateEntryMode.ALLOW_UNTIL_CLOSE && value.getGraceMinutes() != null) {
                        context.add(field + ".graceMinutes", "Grace minutes must be null for ALLOW_UNTIL_CLOSE");
                    }
                }
                case HANDLE_VIOLATION -> {
                    ViolationHandlingConfig value = objectMapper.treeToValue(config, ViolationHandlingConfig.class);
                    validateConfigValue(value, field, context);
                }
                case SCORE_VISIBILITY, ANSWER_VISIBILITY -> {
                    ReleaseSetting value = objectMapper.treeToValue(config, ReleaseSetting.class);
                    validateConfigValue(value, field, context);
                    if (value.getMode() == ReleaseMode.AT_TIME && value.getReleaseAt() == null) {
                        context.add(field + ".releaseAt", "Release time is required for AT_TIME");
                    }
                    if (value.getMode() != null && value.getMode() != ReleaseMode.AT_TIME
                            && value.getReleaseAt() != null) {
                        context.add(field + ".releaseAt", "Release time must be null for this mode");
                    }
                }
                default -> { }
            }
        } catch (JacksonException ex) {
            context.add(field, "Configuration contains an invalid field value");
        }
    }

    private void validateConfigValue(Object config, String field, ValidationContext context) {
        for (ConstraintViolation<Object> violation : validator.validate(config)) {
            context.add(field + "." + violation.getPropertyPath(), violation.getMessage());
        }
    }
}
