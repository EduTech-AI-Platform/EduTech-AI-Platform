package fa.training.assessmentservice.service;

import fa.training.assessmentservice.base.crud.spec.AutoSpecBuilder;
import fa.training.assessmentservice.controller.ExamPolicyController;
import fa.training.assessmentservice.controller.ExamPolicyVersionController;
import fa.training.assessmentservice.domain.ExamPolicy;
import fa.training.assessmentservice.domain.ExamPolicyRule;
import fa.training.assessmentservice.domain.ExamPolicyVersion;
import fa.training.assessmentservice.dto.request.PolicyRuleRequest;
import fa.training.assessmentservice.dto.ExamPolicyDTO;
import fa.training.assessmentservice.dto.response.PolicyVersionResponse;
import fa.training.assessmentservice.dto.PolicyMatchRequest;
import fa.training.assessmentservice.dto.request.VersionMutationRequest;
import fa.training.assessmentservice.dto.request.VersionTokenRequest;
import fa.training.assessmentservice.dto.RubricVersionDTO;
import fa.training.assessmentservice.dto.RubricCriterionDTO;
import fa.training.assessmentservice.helper.RubricScoreValidator;
import java.math.BigDecimal;
import fa.training.assessmentservice.enums.PolicyRuleType;
import fa.training.assessmentservice.enums.PolicyStatus;
import fa.training.assessmentservice.enums.PolicyOwnerScope;
import fa.training.assessmentservice.enums.PolicyVersionState;
import fa.training.assessmentservice.exception.AssessmentConflictException;
import fa.training.assessmentservice.exception.BusinessValidationException;
import fa.training.assessmentservice.exception.GlobalExceptionHandler;
import fa.training.assessmentservice.exception.ResourceNotFoundException;
import fa.training.assessmentservice.mapper.ExamPolicyMapperImpl;
import fa.training.assessmentservice.mapper.PolicyJsonMapper;
import fa.training.assessmentservice.repository.ExamPolicyRepository;
import fa.training.assessmentservice.repository.ExamPolicyRuleRepository;
import fa.training.assessmentservice.repository.ExamPolicyVersionRepository;
import fa.training.assessmentservice.service.impl.ExamPolicyServiceImpl;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.http.MediaType;
import org.springframework.data.repository.query.parser.PartTree;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class ExamPolicyDraftTest {
    private static ValidatorFactory validatorFactory;
    private final ExamPolicyRepository policies = mock(ExamPolicyRepository.class);
    private final ExamPolicyVersionRepository versions = mock(ExamPolicyVersionRepository.class);
    private final ExamPolicyRuleRepository rules = mock(ExamPolicyRuleRepository.class);
    private final EntityManager entityManager = mock(EntityManager.class);
    private final RubricService rubricService = mock(RubricService.class);
    private final ObjectMapper json = JsonMapper.builder().build();
    private ExamPolicyServiceImpl service;
    private ExamPolicy policy;
    private ExamPolicyVersion draft;

    @BeforeAll
    static void openValidator() {
        validatorFactory = Validation.buildDefaultValidatorFactory();
    }

    @AfterAll
    static void closeValidator() {
        validatorFactory.close();
    }

    @BeforeEach
    void setUp() {
        ExamPolicyMapperImpl mapper = new ExamPolicyMapperImpl();
        ReflectionTestUtils.setField(mapper, "policyJsonMapper", new PolicyJsonMapper(json));
        service = new ExamPolicyServiceImpl(new AutoSpecBuilder(), policies, mapper,
                validatorFactory.getValidator(), versions, json, rules, entityManager, rubricService, new RubricScoreValidator(), new fa.training.assessmentservice.helper.PolicyConfigurationMatcher(json));
        policy = new ExamPolicy();
        policy.setId(UUID.randomUUID());
        policy.setStatus(PolicyStatus.ACTIVE);
        policy.setTenantId(1L);
        policy.setOwnerScope(PolicyOwnerScope.ORGANIZATION);
        policy.setName("Original Policy");
        draft = new ExamPolicyVersion();
        draft.setId(UUID.randomUUID());
        draft.setPolicy(policy);
        draft.setRevisionNumber(1);
        draft.setConfigSchemaVersion(1);
        draft.setState(PolicyVersionState.DRAFT);
        draft.setVersion(2L);
        when(versions.findPolicyIdByVersionId(draft.getId())).thenReturn(Optional.of(policy.getId()));
        when(policies.findPolicyById(policy.getId())).thenReturn(Optional.of(policy));
        when(versions.findFirstByPolicy_IdOrderByRevisionNumberDesc(policy.getId())).thenReturn(Optional.of(draft));
        // A real JPA provider increments the token when this force-increment lock is acquired.
        doAnswer(invocation -> {
            draft.setVersion(draft.getVersion() + 1);
            return null;
        }).when(entityManager).lock(draft, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
    }

    @Test
    void createsPolicyAndConfiguredInitialDraftInOneCall() {
        ExamPolicyDTO request = createRequest(List.of(
                rule(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":1}")));
        AtomicReference<ExamPolicyVersion> created = stubVersionCreation();
        when(policies.saveAndFlush(any(ExamPolicy.class))).thenAnswer(invocation -> {
            ExamPolicy saved = invocation.getArgument(0);
            saved.setId(policy.getId());
            return saved;
        });
        when(versions.findFirstByPolicy_IdOrderByRevisionNumberDesc(policy.getId()))
                .thenAnswer(invocation -> Optional.ofNullable(created.get()));

        ExamPolicyDTO result = service.create(request);

        assertEquals(request.getTenantId(), result.getTenantId());
        assertEquals(PolicyStatus.ACTIVE, result.getStatus());
        assertNotNull(result.getConfiguration());
        assertEquals(PolicyVersionState.DRAFT, result.getConfiguration().getState());
        assertEquals(1, result.getConfiguration().getRevisionNumber());
        assertEquals(policy.getId(), result.getConfiguration().getPolicyId());
        assertEquals(json.readTree("{\"maxAttempts\":1}"),
                result.getConfiguration().getRules().getFirst().getConfig());
        assertNull(result.getRules());
        verify(versions).saveAndFlush(any(ExamPolicyVersion.class));
    }

    @Test
    void createsInitialDraftEvenWhenNoRulesAreSelected() {
        AtomicReference<ExamPolicyVersion> created = stubVersionCreation();
        when(policies.saveAndFlush(any(ExamPolicy.class))).thenAnswer(invocation -> {
            ExamPolicy saved = invocation.getArgument(0);
            saved.setId(policy.getId());
            return saved;
        });
        when(versions.findFirstByPolicy_IdOrderByRevisionNumberDesc(policy.getId()))
                .thenAnswer(invocation -> Optional.ofNullable(created.get()));
        ExamPolicyDTO result = service.create(createRequest(List.of()));
        assertNotNull(result.getConfiguration());
        assertTrue(result.getConfiguration().getRules().isEmpty());
    }

    @Test
    void invalidRulesAreRejectedBeforeCreatingAnyPolicyOrDraft() {
        ExamPolicyDTO invalid = createRequest(List.of(
                rule(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":0}")));
        assertThrows(BusinessValidationException.class, () -> service.create(invalid));
        invalid.setRules(null);
        assertThrows(BusinessValidationException.class, () -> service.create(invalid));
        invalid.setRules(List.of());
        invalid.setTenantId(null);
        assertThrows(BusinessValidationException.class, () -> service.create(invalid));
        verify(policies, never()).saveAndFlush(any());
        verify(versions, never()).saveAndFlush(any());
        verifyNoInteractions(rules);
    }

    @Test
    void policyDetailIncludesLatestConfigurationWithoutCreatingADraft() {
        draft.setState(PolicyVersionState.SEALED);
        when(policies.findById(policy.getId())).thenReturn(Optional.of(policy));
        when(versions.findFirstByPolicy_IdOrderByRevisionNumberDesc(policy.getId()))
                .thenReturn(Optional.of(draft));
        ExamPolicyDTO detail = service.getById(policy.getId());
        assertEquals(draft.getId(), detail.getConfiguration().getId());
        assertEquals(PolicyVersionState.SEALED, detail.getConfiguration().getState());
        verify(versions, never()).saveAndFlush(any());
        verifyNoInteractions(rules);
    }

    @Test
    void tabSwitchRuleCannotBeCreatedOrSavedInAnyVersionState() {
        List<PolicyRuleRequest> removed = List.of(rule(PolicyRuleType.MONITOR_TAB_SWITCH, null));
        assertThrows(BusinessValidationException.class, () -> service.create(createRequest(removed)));
        for (PolicyVersionState state : List.of(PolicyVersionState.DRAFT, PolicyVersionState.SEALED)) {
            draft.setState(state);
            assertThrows(BusinessValidationException.class,
                    () -> service.updateVersion(draft.getId(), request(removed)));
        }
        verify(policies, never()).saveAndFlush(any());
        verify(versions, never()).saveAndFlush(any());
        verifyNoInteractions(rules, entityManager);
    }

    @Test
    void archiveAndRestorePreserveConfigurationAndRejectStaleTokens() {
        draft.setState(PolicyVersionState.SEALED);
        draft.getRules().add(storedRule(PolicyRuleType.REQUIRE_FULLSCREEN, null));
        VersionTokenRequest command = new VersionTokenRequest();
        command.setExpectedVersion(0L);
        when(policies.saveAndFlush(policy)).thenAnswer(invocation -> {
            policy.setVersion(policy.getVersion() + 1);
            return policy;
        });
        ExamPolicyDTO archived = service.changeStatus(policy.getId(), PolicyStatus.ARCHIVED, command);
        assertEquals(PolicyStatus.ARCHIVED, archived.getStatus());
        assertEquals(draft.getId(), archived.getConfiguration().getId());
        assertEquals(PolicyVersionState.SEALED, draft.getState());
        assertThrows(ObjectOptimisticLockingFailureException.class,
                () -> service.changeStatus(policy.getId(), PolicyStatus.ACTIVE, command));
        assertThrows(AssessmentConflictException.class,
                () -> service.updateVersion(draft.getId(), request(List.of())));
        command.setExpectedVersion(1L);
        assertEquals(PolicyStatus.ACTIVE, service.changeStatus(policy.getId(), PolicyStatus.ACTIVE, command).getStatus());
        verifyNoInteractions(rules, entityManager);
    }

    @Test
    void validatesStatusTokenBeforeChangingPolicy() {
        assertThrows(BusinessValidationException.class,
                () -> service.changeStatus(policy.getId(), PolicyStatus.ARCHIVED, new VersionTokenRequest()));
        assertEquals(PolicyStatus.ACTIVE, policy.getStatus());
        verify(policies, never()).saveAndFlush(any());
    }

    @Test
    void controllerExposesArchiveAndRestoreWithRequiredTokens() throws Exception {
        ExamPolicyService api = mock(ExamPolicyService.class);
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new ExamPolicyController(api))
                .setControllerAdvice(new GlobalExceptionHandler()).build();
        ExamPolicyDTO response = new ExamPolicyDTO();
        response.setId(policy.getId());
        response.setStatus(PolicyStatus.ARCHIVED);
        response.setVersion(1);
        when(api.changeStatus(eq(policy.getId()), eq(PolicyStatus.ARCHIVED), any())).thenReturn(response);
        String path = "/api/v1/exam-policies/" + policy.getId();
        mvc.perform(post(path + "/archive").contentType(MediaType.APPLICATION_JSON).content("{\"expectedVersion\":0}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ARCHIVED"));
        var command = org.mockito.ArgumentCaptor.forClass(VersionTokenRequest.class);
        verify(api).changeStatus(eq(policy.getId()), eq(PolicyStatus.ARCHIVED), command.capture());
        assertEquals(0L, command.getValue().getExpectedVersion());
        mvc.perform(post(path + "/restore").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
        verify(api, never()).changeStatus(any(), eq(PolicyStatus.ACTIVE), any());
        response.setStatus(PolicyStatus.ACTIVE);
        when(api.changeStatus(eq(policy.getId()), eq(PolicyStatus.ACTIVE), any())).thenReturn(response);
        mvc.perform(post(path + "/restore").contentType(MediaType.APPLICATION_JSON).content("{\"expectedVersion\":1}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ACTIVE"));
    }

    @Test
    void creatingScoringPolicyValidatesRubricBeforePersistingAnything() {
        UUID rubricId = UUID.randomUUID();
        RubricVersionDTO rubric = scoredRubric(rubricId);
        rubric.setTenantId(2L);
        when(rubricService.getVersion(rubricId, 2)).thenReturn(rubric);
        ExamPolicyDTO request = createRequest(List.of(rule(PolicyRuleType.SCORING,
                "{\"rubricId\":\"" + rubricId + "\",\"versionNumber\":2}")));
        assertThrows(BusinessValidationException.class, () -> service.create(request));
        verify(policies, never()).saveAndFlush(any());
        verifyNoInteractions(rules, entityManager);
    }

    @Test
    void scoringPinsAnExistingRubricVersionWithValidScoresInTheSameTenant() {
        UUID rubricId = UUID.randomUUID();
        RubricVersionDTO rubric = scoredRubric(rubricId);
        when(rubricService.getVersion(rubricId, 2)).thenReturn(rubric);
        PolicyVersionResponse response = service.updateVersion(draft.getId(),
                request(List.of(rule(PolicyRuleType.SCORING, "{\"rubricId\":\"" + rubricId + "\",\"versionNumber\":2}")))).getConfiguration();
        assertEquals(2, response.getRules().getFirst().getConfig().get("versionNumber").asInt());
        assertEquals(rubricId.toString(), response.getRules().getFirst().getConfig().get("rubricId").asText());
        verify(rubricService).getVersion(rubricId, 2);
    }

    @Test
    void scoringRejectsWrongTenantMissingVersionsAndInvalidRubricScoresBeforeMutation() {
        UUID rubricId = UUID.randomUUID();
        VersionMutationRequest request = request(List.of(rule(PolicyRuleType.SCORING,
                "{\"rubricId\":\"" + rubricId + "\",\"versionNumber\":2}")));
        RubricVersionDTO rubric = scoredRubric(rubricId);
        when(rubricService.getVersion(rubricId, 2)).thenReturn(rubric);
        rubric.setTenantId(2L);
        assertThrows(BusinessValidationException.class, () -> service.updateVersion(draft.getId(), request));
        rubric.setTenantId(1L);
        rubric.getCriteria().getFirst().setMaxScore(BigDecimal.ONE);
        assertThrows(BusinessValidationException.class, () -> service.updateVersion(draft.getId(), request));
        when(rubricService.getVersion(rubricId, 2)).thenThrow(new ResourceNotFoundException("Rubric version not found"));
        assertThrows(ResourceNotFoundException.class, () -> service.updateVersion(draft.getId(), request));
        verifyNoInteractions(rules, entityManager);
    }

    private RubricVersionDTO scoredRubric(UUID rubricId) {
        RubricVersionDTO rubric = new RubricVersionDTO();
        rubric.setRubricId(rubricId);
        rubric.setVersionNumber(2);
        rubric.setTenantId(1L);
        RubricCriterionDTO criterion = new RubricCriterionDTO();
        criterion.setName("Correctness");
        criterion.setMaxScore(BigDecimal.TEN);
        rubric.setCriteria(List.of(criterion));
        return rubric;
    }

    @Test
    void historicalTabSwitchRuleRemainsReadableAndValidForAssignment() {
        draft.setState(PolicyVersionState.SEALED);
        draft.getRules().add(storedRule(PolicyRuleType.MONITOR_TAB_SWITCH, null));
        when(policies.findById(policy.getId())).thenReturn(Optional.of(policy));

        PolicyVersionResponse result = service.getById(policy.getId()).getConfiguration();

        assertEquals(PolicyRuleType.MONITOR_TAB_SWITCH, result.getRules().getFirst().getType());
        assertEquals(PolicyVersionState.SEALED, result.getState());
        assertDoesNotThrow(() -> service.validateRules(
                request(List.of(rule(PolicyRuleType.MONITOR_TAB_SWITCH, null)))));
        verifyNoInteractions(rules, entityManager);
    }

    @Test
    void editingHistoricalSealedVersionOmitsTabSwitchWithoutChangingOriginal() {
        draft.setState(PolicyVersionState.SEALED);
        ExamPolicyRule historical = storedRule(PolicyRuleType.MONITOR_TAB_SWITCH, null);
        draft.getRules().add(historical);
        stubVersionCreation();

        PolicyVersionResponse result = service.updateVersion(draft.getId(),
                request(List.of(rule(PolicyRuleType.REQUIRE_FULLSCREEN, null)))).getConfiguration();

        assertNotEquals(draft.getId(), result.getId());
        assertEquals(PolicyRuleType.REQUIRE_FULLSCREEN, result.getRules().getFirst().getType());
        assertEquals(List.of(historical), draft.getRules());
        assertEquals(PolicyVersionState.SEALED, draft.getState());
        verify(rules, never()).deleteAll(any());
    }

    @Test
    void editingSealedConfigurationCreatesANewNamedPolicyWithoutChangingTheOriginal() {
        draft.setState(PolicyVersionState.SEALED);
        draft.setConfigSchemaVersion(2);
        ExamPolicyRule original = storedRule(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":1}");
        draft.getRules().add(original);
        stubVersionCreation();
        when(versions.findFirstByPolicy_IdOrderByRevisionNumberDesc(policy.getId()))
                .thenReturn(Optional.of(draft));

        PolicyVersionResponse result = service.updateVersion(draft.getId(),
                request(List.of(rule(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":2}")))).getConfiguration();

        assertNotEquals(draft.getId(), result.getId());
        assertEquals(1, result.getRevisionNumber());
        assertNotEquals(policy.getId(), result.getPolicyId());
        assertEquals(PolicyVersionState.DRAFT, result.getState());
        assertEquals(0, result.getVersion());
        assertEquals(2, result.getRules().getFirst().getConfig().get("maxAttempts").asInt());
        assertEquals(PolicyVersionState.SEALED, draft.getState());
        assertEquals(2, draft.getVersion());
        assertEquals(List.of(original), draft.getRules());
        assertEquals("{\"maxAttempts\":1}", original.getConfigJson());
        var newDraft = org.mockito.ArgumentCaptor.forClass(ExamPolicyVersion.class);
        verify(versions).saveAndFlush(newDraft.capture());
        assertEquals(1, newDraft.getValue().getConfigSchemaVersion());
        assertNotSame(original, newDraft.getValue().getRules().getFirst());
        assertSame(newDraft.getValue(), newDraft.getValue().getRules().getFirst().getPolicyVersion());
        verify(rules, never()).deleteAll(anyList());
        verifyNoInteractions(entityManager);
    }

    @Test
    void editingExistingDraftDoesNotCreateAnotherRevision() {
        when(versions.findFirstByPolicy_IdOrderByRevisionNumberDesc(policy.getId()))
                .thenReturn(Optional.of(draft));
        PolicyVersionResponse result = service.updateVersion(draft.getId(),
                request(List.of(rule(PolicyRuleType.RANDOMIZE_QUESTIONS, null)))).getConfiguration();
        assertEquals(draft.getId(), result.getId());
        assertEquals(1, result.getRevisionNumber());
        assertEquals(3, result.getVersion());
        verify(versions, never()).saveAndFlush(any());
    }

    @Test
    void matchingIgnoresRuleAndJsonKeyOrderButIncludesEveryConfigField() {
        var matcher = new fa.training.assessmentservice.helper.PolicyConfigurationMatcher(json);
        draft.getRules().add(storedRule(PolicyRuleType.LATE_ENTRY, "{\"mode\":\"GRACE_PERIOD\",\"graceMinutes\":5,\"future\":{\"b\":2,\"a\":1}}"));
        draft.getRules().add(storedRule(PolicyRuleType.RANDOMIZE_QUESTIONS, null));
        List<PolicyRuleRequest> input = List.of(rule(PolicyRuleType.RANDOMIZE_QUESTIONS, "null"),
                rule(PolicyRuleType.LATE_ENTRY, "{\"future\":{\"a\":1,\"b\":2},\"graceMinutes\":5,\"mode\":\"GRACE_PERIOD\"}"));
        assertTrue(matcher.matches(input, draft));
        input.getLast().setConfig(json.readTree("{\"future\":{\"a\":1,\"b\":3},\"graceMinutes\":5,\"mode\":\"GRACE_PERIOD\"}"));
        assertFalse(matcher.matches(input, draft));
        assertFalse(matcher.matches(List.of(input.getFirst()), draft));
    }

    @Test
    void matcherHandlesFifteenConfigFieldsWithoutListingTheirNames() {
        var matcher = new fa.training.assessmentservice.helper.PolicyConfigurationMatcher(json);
        var config = json.createObjectNode();
        for (int index = 0; index < 15; index++) config.put("setting" + index, index);
        draft.getRules().add(storedRule(PolicyRuleType.HANDLE_VIOLATION, json.writeValueAsString(config)));
        PolicyRuleRequest input = new PolicyRuleRequest();
        input.setType(PolicyRuleType.HANDLE_VIOLATION);
        input.setConfig(config);
        assertTrue(matcher.matches(List.of(input), draft));
        config.put("setting14", 99);
        assertFalse(matcher.matches(List.of(input), draft));
    }

    @Test
    void duplicateCreationNeedsExplicitConfirmationAndReturnsExistingMetadata() {
        draft.getRules().add(storedRule(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":2}"));
        when(versions.findMatchingCandidates(1L, PolicyOwnerScope.ORGANIZATION)).thenReturn(List.of(draft));
        List<PolicyRuleRequest> selected = List.of(rule(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":2}"));
        ExamPolicyDTO request = createRequest(selected);
        assertThrows(AssessmentConflictException.class, () -> service.create(request));
        verify(policies, never()).saveAndFlush(any());
        PolicyMatchRequest check = new PolicyMatchRequest();
        check.setTenantId(1L); check.setOwnerScope(PolicyOwnerScope.ORGANIZATION); check.setRules(selected);
        List<ExamPolicyDTO> matches = service.findMatches(check);
        assertEquals(policy.getName(), matches.getFirst().getName());
        assertEquals(draft.getId(), matches.getFirst().getConfiguration().getId());
        var created = stubVersionCreation();
        request.setAllowDuplicate(true);
        ExamPolicyDTO result = service.create(request);
        assertNotEquals(policy.getId(), result.getId());
        assertEquals(1, created.get().getRevisionNumber());
    }

    @Test
    void draftUpdateChecksOtherPoliciesButDoesNotMatchItself() {
        draft.getRules().add(storedRule(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":1}"));
        when(versions.findMatchingCandidates(1L, PolicyOwnerScope.ORGANIZATION)).thenReturn(List.of(draft));
        service.updateVersion(draft.getId(), request(List.of(rule(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":1}"))));
        ExamPolicy other = new ExamPolicy(); other.setId(UUID.randomUUID());
        ExamPolicyVersion otherVersion = new ExamPolicyVersion(); otherVersion.setPolicy(other);
        otherVersion.getRules().add(storedRule(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":2}"));
        when(versions.findMatchingCandidates(1L, PolicyOwnerScope.ORGANIZATION)).thenReturn(List.of(draft, otherVersion));
        VersionMutationRequest update = request(List.of(rule(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":2}")));
        update.setExpectedVersion(draft.getVersion());
        assertThrows(AssessmentConflictException.class, () -> service.updateVersion(draft.getId(), update));
    }

    @Test
    void sealedCopyRequiresANameBeforeCreatingAnything() {
        draft.setState(PolicyVersionState.SEALED);
        VersionMutationRequest input = request(List.of()); input.setName("  ");
        assertThrows(BusinessValidationException.class, () -> service.updateVersion(draft.getId(), input));
        verify(policies, never()).saveAndFlush(any());
        verify(versions, never()).saveAndFlush(any());
    }

    @Test
    void sealedCopyCanChooseANewScopeWithoutChangingItsSource() {
        draft.setState(PolicyVersionState.SEALED);
        stubVersionCreation();
        VersionMutationRequest input = request(List.of());
        input.setOwnerScope(PolicyOwnerScope.PERSONAL);
        ExamPolicyDTO result = service.updateVersion(draft.getId(), input);
        assertEquals(PolicyOwnerScope.PERSONAL, result.getOwnerScope());
        assertEquals(PolicyOwnerScope.ORGANIZATION, policy.getOwnerScope());
        assertNotEquals(policy.getId(), result.getId());
        verify(versions).findMatchingCandidates(1L, PolicyOwnerScope.PERSONAL);
    }

    @Test
    void invalidOrStaleSealedEditsNeverCreateAnotherRevision() {
        draft.setState(PolicyVersionState.SEALED);
        when(versions.findFirstByPolicy_IdOrderByRevisionNumberDesc(policy.getId()))
                .thenReturn(Optional.of(draft));
        assertThrows(BusinessValidationException.class, () -> service.updateVersion(
                draft.getId(), request(List.of(
                        rule(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":0}")))));
        VersionMutationRequest stale = request(List.of());
        stale.setExpectedVersion(1L);
        assertThrows(ObjectOptimisticLockingFailureException.class,
                () -> service.updateVersion(draft.getId(), stale));
        // Even equal optimistic tokens must not allow an old version ID to overwrite the current draft.
        UUID previousVersionId = UUID.randomUUID();
        when(versions.findPolicyIdByVersionId(previousVersionId)).thenReturn(Optional.of(policy.getId()));
        assertThrows(AssessmentConflictException.class,
                () -> service.updateVersion(previousVersionId, request(List.of())));
        verify(versions, never()).saveAndFlush(any());
        verifyNoInteractions(rules, entityManager);
    }

    @Test
    void archivedOrMissingPoliciesCannotCreateEditedVersions() {
        policy.setStatus(PolicyStatus.ARCHIVED);
        assertThrows(AssessmentConflictException.class,
                () -> service.updateVersion(draft.getId(), request(List.of())));
        when(policies.findPolicyById(policy.getId())).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class,
                () -> service.updateVersion(draft.getId(), request(List.of())));
        policy.setStatus(PolicyStatus.ACTIVE);
        when(policies.findPolicyById(policy.getId())).thenReturn(Optional.of(policy));
        when(versions.findFirstByPolicy_IdOrderByRevisionNumberDesc(policy.getId()))
                .thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class,
                () -> service.updateVersion(draft.getId(), request(List.of())));
        verify(versions, never()).saveAndFlush(any());
        verifyNoInteractions(rules, entityManager);
    }

    @Test
    void unknownVersionIsRejectedBeforeLockingAnyPolicy() {
        UUID missingVersionId = UUID.randomUUID();
        assertThrows(ResourceNotFoundException.class,
                () -> service.updateVersion(missingVersionId, request(List.of())));
        verify(versions).findPolicyIdByVersionId(missingVersionId);
        verify(policies, never()).findPolicyById(any());
        verify(versions, never()).saveAndFlush(any());
        verifyNoInteractions(rules, entityManager);
    }

    @Test
    void metadataEndpointDoesNotSilentlyIgnoreSubmittedRules() {
        when(policies.findById(policy.getId())).thenReturn(Optional.of(policy));
        ExamPolicyDTO request = createRequest(List.of());
        request.setExpectedVersion(policy.getVersion());
        BusinessValidationException error = assertThrows(BusinessValidationException.class,
                () -> service.update(policy.getId(), request));
        assertTrue(error.getErrors().containsKey("rules"));
        verify(policies, never()).saveAndFlush(any());
    }

    @Test
    void staleMetadataTokenDoesNotUpdatePolicy() {
        policy.setVersion(3);
        when(policies.findById(policy.getId())).thenReturn(Optional.of(policy));
        ExamPolicyDTO request = new ExamPolicyDTO();
        request.setName("Updated policy");
        request.setExpectedVersion(2);

        assertThrows(ObjectOptimisticLockingFailureException.class,
                () -> service.update(policy.getId(), request));

        verify(policies, never()).saveAndFlush(any());
    }

    @Test
    void deletingPolicyWithVersionsIsRejected() {
        when(policies.findById(policy.getId())).thenReturn(Optional.of(policy));
        when(versions.existsByPolicy_Id(policy.getId())).thenReturn(true);

        assertThrows(AssessmentConflictException.class, () -> service.delete(policy.getId()));

        verify(policies, never()).delete(any(ExamPolicy.class));
    }

    @Test
    void deletingPolicyWithoutVersionsIsAlsoRejected() {
        when(policies.findById(policy.getId())).thenReturn(Optional.of(policy));
        when(versions.existsByPolicy_Id(policy.getId())).thenReturn(false);

        assertThrows(AssessmentConflictException.class, () -> service.delete(policy.getId()));

        verify(policies, never()).delete(any(ExamPolicy.class));
    }

    @Test
    void inheritedDeleteIsHiddenDisabledAndDoesNotInvokeService() throws Exception {
        ExamPolicyService api = mock(ExamPolicyService.class);
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new ExamPolicyController(api))
                .setControllerAdvice(new GlobalExceptionHandler()).build();
        mvc.perform(delete("/api/v1/exam-policies/" + policy.getId()))
                .andExpect(status().isMethodNotAllowed());
        assertTrue(ExamPolicyController.class.getMethod("delete", UUID.class)
                .getAnnotation(io.swagger.v3.oas.annotations.Operation.class).hidden());
        assertTrue(fa.training.assessmentservice.base.crud.controller.BaseCrudController.class
                .isAssignableFrom(ExamPolicyController.class));
        verifyNoInteractions(api);
    }

    @ParameterizedTest
    @org.junit.jupiter.params.provider.EnumSource(PolicyStatus.class)
    @SuppressWarnings("unchecked")
    void listsKeepActiveAndArchivedPoliciesSeparate(PolicyStatus expectedStatus) {
        when(policies.findAll(any(org.springframework.data.jpa.domain.Specification.class), any(org.springframework.data.domain.Pageable.class)))
                .thenReturn(org.springframework.data.domain.Page.empty());
        if (expectedStatus == PolicyStatus.ACTIVE) {
            service.getAll(org.springframework.data.domain.PageRequest.of(0, 10), null, new fa.training.assessmentservice.dto.PolicyFilter());
        } else {
            service.getArchived(org.springframework.data.domain.PageRequest.of(0, 10), null, new fa.training.assessmentservice.dto.PolicyFilter());
        }
        var captured = org.mockito.ArgumentCaptor.forClass(org.springframework.data.jpa.domain.Specification.class);
        verify(policies).findAll(captured.capture(), any(org.springframework.data.domain.Pageable.class));
        jakarta.persistence.criteria.Root<ExamPolicy> root = mock(jakarta.persistence.criteria.Root.class);
        jakarta.persistence.criteria.Path<Object> status = mock(jakarta.persistence.criteria.Path.class);
        jakarta.persistence.criteria.CriteriaBuilder builder = mock(jakarta.persistence.criteria.CriteriaBuilder.class);
        when(root.get("status")).thenReturn(status);
        captured.getValue().toPredicate(root, null, builder);
        verify(builder).equal(status, expectedStatus);
    }

    @Test
    void archivedListRouteDoesNotResolveAsPolicyId() throws Exception {
        ExamPolicyService api = mock(ExamPolicyService.class);
        when(api.getArchived(any(), eq("Java"), any())).thenReturn(
                org.springframework.data.domain.Page.empty(org.springframework.data.domain.PageRequest.of(1, 10)));
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new ExamPolicyController(api))
                .setCustomArgumentResolvers(new org.springframework.data.web.PageableHandlerMethodArgumentResolver())
                .setControllerAdvice(new GlobalExceptionHandler()).build();
        mvc.perform(get("/api/v1/exam-policies/archived").param("search", "Java")
                        .param("page", "1").param("size", "10").param("ownerScope", "ORGANIZATION"))
                .andExpect(status().isOk());
        verify(api).getArchived(eq(org.springframework.data.domain.PageRequest.of(1, 10)), eq("Java"),
                argThat(filter -> filter.getOwnerScope() == PolicyOwnerScope.ORGANIZATION));
        verify(api, never()).getById(any());
    }

    @Test
    void archivedPolicyCannotBeReadOrMutatedViaMetadataPutOrPatch() {
        policy.setStatus(PolicyStatus.ARCHIVED);
        when(policies.findById(policy.getId())).thenReturn(Optional.of(policy));
        ExamPolicyDTO update = createRequest(null);
        update.setExpectedVersion(0);
        assertThrows(ResourceNotFoundException.class, () -> service.getById(policy.getId()));
        assertThrows(AssessmentConflictException.class, () -> service.update(policy.getId(), update));
        assertThrows(AssessmentConflictException.class, () -> service.patch(policy.getId(), update));
        verify(policies, never()).saveAndFlush(any());
    }

    @Test
    void derivedPolicyQueriesResolveExistingEntityProperties() {
        PartTree policyQuery = new PartTree("findPolicyById", ExamPolicy.class);
        PartTree versionQuery = new PartTree("findVersionById", ExamPolicyVersion.class);
        PartTree existsQuery = new PartTree("existsByPolicy_Id", ExamPolicyVersion.class);

        assertEquals("id", policyQuery.getParts().iterator().next().getProperty().toDotPath());
        assertEquals("id", versionQuery.getParts().iterator().next().getProperty().toDotPath());
        assertEquals("policy.id", existsQuery.getParts().iterator().next().getProperty().toDotPath());
        assertTrue(existsQuery.isExistsProjection());
    }

    private AtomicReference<ExamPolicyVersion> stubVersionCreation() {
        AtomicReference<ExamPolicyVersion> created = new AtomicReference<>();
        when(policies.saveAndFlush(any(ExamPolicy.class))).thenAnswer(invocation -> {
            ExamPolicy saved = invocation.getArgument(0);
            saved.setId(UUID.randomUUID());
            return saved;
        });
        when(versions.findFirstByPolicy_IdOrderByRevisionNumberDesc(any(UUID.class)))
                .thenAnswer(invocation -> created.get() != null && created.get().getPolicy().getId().equals(invocation.getArgument(0))
                        ? Optional.of(created.get()) : Optional.of(draft));
        when(versions.saveAndFlush(any(ExamPolicyVersion.class))).thenAnswer(invocation -> {
            ExamPolicyVersion version = invocation.getArgument(0);
            version.setId(UUID.randomUUID());
            created.set(version);
            return version;
        });
        return created;
    }

    private ExamPolicyDTO createRequest(List<PolicyRuleRequest> selectedRules) {
        ExamPolicyDTO request = new ExamPolicyDTO();
        request.setTenantId(1L);
        request.setName("TEST Policy with configuration");
        request.setOwnerScope(PolicyOwnerScope.ORGANIZATION);
        request.setRules(selectedRules);
        return request;
    }

    @Test
    void readingPolicyDetailMapsStoredJsonWithoutCreatingData() {
        draft.getRules().add(storedRule(PolicyRuleType.HANDLE_VIOLATION,
                "{\"action\":\"AUTO_SUBMIT\",\"threshold\":3}"));
        when(policies.findById(policy.getId())).thenReturn(Optional.of(policy));
        PolicyVersionResponse result = service.getById(policy.getId()).getConfiguration();
        assertEquals(policy.getId(), result.getPolicyId());
        assertEquals(3, result.getRules().getFirst().getConfig().get("threshold").asInt());
        verify(versions, never()).saveAndFlush(any());
        verifyNoInteractions(rules);
    }

    @Test
    void staleTokenDoesNotMutateRules() {
        VersionMutationRequest request = request(List.of());
        request.setExpectedVersion(1L);
        assertThrows(ObjectOptimisticLockingFailureException.class,
                () -> service.updateVersion(draft.getId(), request));
        verifyNoInteractions(rules, entityManager);
    }

    @Test
    void replacesRulesAndReturnsTheIncrementedDraftToken() {
        draft.getRules().add(storedRule(PolicyRuleType.MONITOR_TAB_SWITCH, null));
        VersionMutationRequest request = request(List.of(
                rule(PolicyRuleType.HANDLE_VIOLATION, "{\"action\":\"AUTO_SUBMIT\",\"threshold\":3}"),
                rule(PolicyRuleType.REQUIRE_FULLSCREEN, null)));
        PolicyVersionResponse response = service.updateVersion(draft.getId(), request).getConfiguration();
        assertEquals(3, response.getVersion());
        assertEquals(2, response.getRules().size());
        assertEquals(PolicyRuleType.HANDLE_VIOLATION, response.getRules().getFirst().getType());
        assertNull(response.getRules().get(1).getConfig());
        assertTrue(draft.getRules().stream().allMatch(rule -> rule.getPolicyVersion() == draft));
        var order = inOrder(entityManager, rules);
        order.verify(entityManager).lock(draft, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
        order.verify(rules).deleteAll(anyList());
        order.verify(rules).flush();
        order.verify(rules).saveAll(anyList());
        order.verify(rules).flush();
        order.verify(entityManager).flush();
    }

    @Test
    void emptyListRemovesAllRulesAndStillChangesToken() {
        draft.getRules().add(storedRule(PolicyRuleType.REQUIRE_FULLSCREEN, null));
        PolicyVersionResponse response = service.updateVersion(draft.getId(), request(List.of())).getConfiguration();
        assertTrue(response.getRules().isEmpty());
        assertEquals(3, response.getVersion());
    }

    @Test
    void duplicateRuleTypesAreRejectedBeforeAnyMutation() {
        VersionMutationRequest request = request(List.of(
                rule(PolicyRuleType.REQUIRE_FULLSCREEN, null),
                rule(PolicyRuleType.REQUIRE_FULLSCREEN, null)));
        BusinessValidationException error = assertThrows(BusinessValidationException.class,
                () -> service.updateVersion(draft.getId(), request));
        assertTrue(error.getErrors().containsKey("rules[1].type"));
        verifyNoInteractions(rules, entityManager);
    }

    static Stream<Arguments> invalidConfigs() {
        return Stream.of(
                Arguments.of(PolicyRuleType.ATTEMPT_LIMIT, null),
                Arguments.of(PolicyRuleType.ATTEMPT_LIMIT, "{}"),
                Arguments.of(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":null}"),
                Arguments.of(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":0}"),
                Arguments.of(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":-1}"),
                Arguments.of(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":1.5}"),
                Arguments.of(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":\"1\"}"),
                Arguments.of(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":true}"),
                Arguments.of(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":2147483648}"),
                Arguments.of(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":1,\"unknown\":true}"),
                Arguments.of(PolicyRuleType.LATE_ENTRY, "{}"),
                Arguments.of(PolicyRuleType.LATE_ENTRY, "{\"mode\":\"GRACE_PERIOD\"}"),
                Arguments.of(PolicyRuleType.LATE_ENTRY, "{\"mode\":\"GRACE_PERIOD\",\"graceMinutes\":0}"),
                Arguments.of(PolicyRuleType.LATE_ENTRY, "{\"mode\":\"GRACE_PERIOD\",\"graceMinutes\":1.5}"),
                Arguments.of(PolicyRuleType.LATE_ENTRY, "{\"mode\":\"ALLOW_UNTIL_CLOSE\",\"graceMinutes\":5}"),
                Arguments.of(PolicyRuleType.LATE_ENTRY, "{\"mode\":0}"),
                Arguments.of(PolicyRuleType.LATE_ENTRY, "{\"mode\":\"DENY\"}"),
                Arguments.of(PolicyRuleType.HANDLE_VIOLATION, "{\"action\":\"AUTO_SUBMIT\"}"),
                Arguments.of(PolicyRuleType.HANDLE_VIOLATION, "{\"action\":\"UNKNOWN\",\"threshold\":3}"),
                Arguments.of(PolicyRuleType.HANDLE_VIOLATION, "{\"action\":\"AUTO_SUBMIT\",\"threshold\":-1}"),
                Arguments.of(PolicyRuleType.HANDLE_VIOLATION, "{\"action\":\"AUTO_SUBMIT\",\"threshold\":\"3\"}"),
                Arguments.of(PolicyRuleType.HANDLE_VIOLATION, "{\"action\":\"AUTO_SUBMIT\",\"threshold\":2147483648}"),
                Arguments.of(PolicyRuleType.HANDLE_VIOLATION, "{\"action\":\"AUTO_SUBMIT\",\"threshold\":3,\"unknown\":true}"),
                Arguments.of(PolicyRuleType.SCORE_VISIBILITY, "{\"mode\":\"AT_TIME\"}"),
                Arguments.of(PolicyRuleType.ANSWER_VISIBILITY, "{\"mode\":\"NEVER\",\"releaseAt\":\"2026-11-01T10:00:00Z\"}"),
                Arguments.of(PolicyRuleType.SCORE_VISIBILITY, "{\"mode\":\"AT_TIME\",\"releaseAt\":\"bad-time\"}"),
                Arguments.of(PolicyRuleType.SCORE_VISIBILITY, "{\"mode\":\"AT_TIME\",\"releaseAt\":123}"),
                Arguments.of(PolicyRuleType.REQUIRE_FULLSCREEN, "{}"),
                Arguments.of(PolicyRuleType.MONITOR_TAB_SWITCH, "false"),
                Arguments.of(PolicyRuleType.SCORING, "{}"),
                Arguments.of(PolicyRuleType.SCORING, "{\"rubricId\":\"not-a-uuid\",\"versionNumber\":1}"),
                Arguments.of(PolicyRuleType.SCORING, "{\"rubricId\":\"11111111-1111-4111-8111-111111111111\",\"versionNumber\":0}"),
                Arguments.of(PolicyRuleType.SCORING, "{\"rubricId\":\"11111111-1111-4111-8111-111111111111\",\"versionNumber\":\"1\"}"),
                Arguments.of(PolicyRuleType.LATE_ENTRY, "[]"),
                Arguments.of(PolicyRuleType.LATE_ENTRY, "null")
        );
    }

    @ParameterizedTest
    @MethodSource("invalidConfigs")
    void invalidConfigDoesNotDeleteExistingRules(PolicyRuleType type, String config) {
        ExamPolicyRule existing = storedRule(PolicyRuleType.REQUIRE_FULLSCREEN, null);
        draft.getRules().add(existing);
        assertThrows(BusinessValidationException.class, () -> service.updateVersion(draft.getId(),
                request(List.of(rule(type, config)))));
        assertEquals(List.of(existing), draft.getRules());
        verifyNoInteractions(rules, entityManager);
    }

    static Stream<Arguments> validConfigs() {
        return Stream.of(
                Arguments.of(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":1}"),
                Arguments.of(PolicyRuleType.ATTEMPT_LIMIT, "{\"maxAttempts\":3}"),
                Arguments.of(PolicyRuleType.LATE_ENTRY, "{\"mode\":\"GRACE_PERIOD\",\"graceMinutes\":15}"),
                Arguments.of(PolicyRuleType.LATE_ENTRY, "{\"mode\":\"ALLOW_UNTIL_CLOSE\",\"graceMinutes\":null}"),
                Arguments.of(PolicyRuleType.HANDLE_VIOLATION, "{\"action\":\"MANUAL_REVIEW\",\"threshold\":3}"),
                Arguments.of(PolicyRuleType.HANDLE_VIOLATION, "{\"action\":\"TERMINATE_ATTEMPT\",\"threshold\":1}"),
                Arguments.of(PolicyRuleType.SCORE_VISIBILITY, "{\"mode\":\"MANUAL\"}"),
                Arguments.of(PolicyRuleType.ANSWER_VISIBILITY, "{\"mode\":\"AT_TIME\",\"releaseAt\":\"2026-11-01T10:00:00Z\"}")
        );
    }

    @ParameterizedTest
    @MethodSource("validConfigs")
    void acceptsSupportedTypedConfigs(PolicyRuleType type, String config) {
        PolicyVersionResponse response = service.updateVersion(draft.getId(), request(List.of(rule(type, config)))).getConfiguration();
        assertEquals(json.readTree(config), response.getRules().getFirst().getConfig());
        assertEquals(3, response.getVersion());
    }

    @Test
    void missingTokenListOrRuleElementsAreValidationErrors() {
        VersionMutationRequest request = request(List.of());
        request.setExpectedVersion(null);
        assertThrows(BusinessValidationException.class, () -> service.updateVersion(draft.getId(), request));
        request.setExpectedVersion(-1L);
        assertThrows(BusinessValidationException.class, () -> service.updateVersion(draft.getId(), request));
        request.setExpectedVersion(2L);
        request.setRules(null);
        assertThrows(BusinessValidationException.class, () -> service.updateVersion(draft.getId(), request));
        request.setRules(Arrays.asList((PolicyRuleRequest) null));
        assertThrows(BusinessValidationException.class, () -> service.updateVersion(draft.getId(), request));
        verifyNoInteractions(rules, entityManager);
    }

    @Test
    void standaloneDraftRoutesAreNoLongerExposed() throws Exception {
        ExamPolicyService api = mock(ExamPolicyService.class);
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new ExamPolicyController(api), new ExamPolicyVersionController(api))
                .build();
        String path = "/api/v1/exam-policies/" + policy.getId() + "/draft";
        mvc.perform(post(path)).andExpect(status().isNotFound());
        mvc.perform(get(path)).andExpect(status().isNotFound());
        mvc.perform(put(path).contentType(MediaType.APPLICATION_JSON)
                .content("{\"expectedVersion\":0,\"rules\":[]}")).andExpect(status().isNotFound());
        verifyNoInteractions(api);
    }

    @Test
    void controllerAcceptsPolicyAndRulesTogetherAndReturnsConfiguration() throws Exception {
        ExamPolicyService api = mock(ExamPolicyService.class);
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new ExamPolicyController(api), new ExamPolicyVersionController(api))
                .setControllerAdvice(new GlobalExceptionHandler()).build();
        ExamPolicyDTO response = createRequest(List.of());
        response.setId(policy.getId());
        PolicyVersionResponse configuration = new PolicyVersionResponse();
        configuration.setId(draft.getId());
        configuration.setState(PolicyVersionState.DRAFT);
        response.setConfiguration(configuration);
        when(api.create(any(ExamPolicyDTO.class))).thenReturn(response);
        String body = """
                {
                  "tenantId": %s,
                  "name": "Policy with configuration",
                  "ownerScope": "ORGANIZATION",
                  "rules": [{"type":"ATTEMPT_LIMIT","config":{"maxAttempts":1}}]
                }
                """.formatted(response.getTenantId());
        mvc.perform(post("/api/v1/exam-policies").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.configuration.id").value(draft.getId().toString()))
                .andExpect(jsonPath("$.configuration.state").value("DRAFT"))
                .andExpect(jsonPath("$.rules").doesNotExist());
        var submitted = org.mockito.ArgumentCaptor.forClass(ExamPolicyDTO.class);
        verify(api).create(submitted.capture());
        assertEquals(1, submitted.getValue().getRules().size());
        assertEquals(PolicyRuleType.ATTEMPT_LIMIT, submitted.getValue().getRules().getFirst().getType());

        mvc.perform(post("/api/v1/exam-policies").contentType(MediaType.APPLICATION_JSON)
                .content(body.replace(",\n  \"rules\": [{\"type\":\"ATTEMPT_LIMIT\",\"config\":{\"maxAttempts\":1}}]", "")))
                .andExpect(status().isBadRequest());
        verify(api, times(1)).create(any(ExamPolicyDTO.class));
    }

    @Test
    void controllerRoutesVersionEditsWithIdentityAndOptimisticToken() throws Exception {
        ExamPolicyService api = mock(ExamPolicyService.class);
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new ExamPolicyController(api), new ExamPolicyVersionController(api))
                .setControllerAdvice(new GlobalExceptionHandler()).build();
        PolicyVersionResponse response = new PolicyVersionResponse();
        response.setId(UUID.randomUUID());
        response.setRevisionNumber(2);
        response.setState(PolicyVersionState.DRAFT);
        ExamPolicyDTO savedPolicy = new ExamPolicyDTO();
        savedPolicy.setConfiguration(response);
        when(api.updateVersion(eq(draft.getId()), any())).thenReturn(savedPolicy);
        String path = "/api/v1/exam-policy-versions/" + draft.getId();
        mvc.perform(put(path).contentType(MediaType.APPLICATION_JSON)
                .content("{\"expectedVersion\":2,\"rules\":[]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.configuration.id").value(response.getId().toString()))
                .andExpect(jsonPath("$.configuration.revisionNumber").value(2));
        var submitted = org.mockito.ArgumentCaptor.forClass(VersionMutationRequest.class);
        verify(api).updateVersion(eq(draft.getId()), submitted.capture());
        assertEquals(2L, submitted.getValue().getExpectedVersion());
        mvc.perform(put(path).contentType(MediaType.APPLICATION_JSON).content("{\"rules\":[]}"))
                .andExpect(status().isBadRequest());
        when(api.updateVersion(eq(draft.getId()), any()))
                .thenThrow(new ObjectOptimisticLockingFailureException(ExamPolicyVersion.class, draft.getId()));
        mvc.perform(put(path).contentType(MediaType.APPLICATION_JSON)
                .content("{\"expectedVersion\":1,\"rules\":[]}"))
                .andExpect(status().isConflict());
    }

    private VersionMutationRequest request(List<PolicyRuleRequest> selectedRules) {
        VersionMutationRequest request = new VersionMutationRequest();
        request.setName("Policy copy");
        request.setExpectedVersion(2L);
        request.setRules(selectedRules);
        return request;
    }

    private PolicyRuleRequest rule(PolicyRuleType type, String config) {
        PolicyRuleRequest request = new PolicyRuleRequest();
        request.setType(type);
        request.setConfig(config == null ? null : json.readTree(config));
        return request;
    }

    private ExamPolicyRule storedRule(PolicyRuleType type, String config) {
        ExamPolicyRule rule = new ExamPolicyRule();
        rule.setId(UUID.randomUUID());
        rule.setPolicyVersion(draft);
        rule.setType(type);
        rule.setConfigJson(config);
        return rule;
    }
}
