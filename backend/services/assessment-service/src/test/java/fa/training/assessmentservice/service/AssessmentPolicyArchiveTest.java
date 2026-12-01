package fa.training.assessmentservice.service;

import fa.training.assessmentservice.base.crud.spec.AutoSpecBuilder;
import fa.training.assessmentservice.controller.AssessmentPolicyController;
import fa.training.assessmentservice.domain.*;
import fa.training.assessmentservice.dto.*;
import fa.training.assessmentservice.dto.request.AssessmentPolicyRequest;
import fa.training.assessmentservice.dto.request.VersionTokenRequest;
import fa.training.assessmentservice.enums.*;
import fa.training.assessmentservice.exception.AssessmentConflictException;
import fa.training.assessmentservice.exception.GlobalExceptionHandler;
import fa.training.assessmentservice.exception.ResourceNotFoundException;
import fa.training.assessmentservice.helper.RubricScoreValidator;
import fa.training.assessmentservice.mapper.*;
import fa.training.assessmentservice.repository.*;
import fa.training.assessmentservice.service.impl.AssessmentPolicyServiceImpl;
import fa.training.assessmentservice.service.impl.ExamPolicyServiceImpl;
import jakarta.persistence.EntityManager;
import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.*;
import org.springframework.http.MediaType;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import tools.jackson.databind.json.JsonMapper;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class AssessmentPolicyArchiveTest {
    private static ValidatorFactory validators;
    private final AssessmentRepository assessments = mock(AssessmentRepository.class);
    private final AssessmentPolicyRepository links = mock(AssessmentPolicyRepository.class);
    private final ExamPolicyRepository policies = mock(ExamPolicyRepository.class);
    private final ExamPolicyVersionRepository versions = mock(ExamPolicyVersionRepository.class);
    private final ExamPolicyRuleRepository rules = mock(ExamPolicyRuleRepository.class);
    private final AssessmentService assessmentService = mock(AssessmentService.class);
    private AssessmentPolicyServiceImpl service;
    private Assessment assessment;
    private ExamPolicy policy;
    private ExamPolicyVersion version;
    private AssessmentPolicy link;

    @BeforeAll
    static void openValidator() { validators = Validation.buildDefaultValidatorFactory(); }

    @AfterAll
    static void closeValidator() { validators.close(); }

    @BeforeEach
    void setUp() {
        var policyMapper = new ExamPolicyMapperImpl();
        ReflectionTestUtils.setField(policyMapper, "policyJsonMapper", new PolicyJsonMapper(JsonMapper.builder().build()));
        var linkMapper = new AssessmentPolicyMapperImpl();
        ReflectionTestUtils.setField(linkMapper, "examPolicyMapper", policyMapper);
        var policyService = new ExamPolicyServiceImpl(new AutoSpecBuilder(), policies, policyMapper,
                validators.getValidator(), versions, JsonMapper.builder().build(), rules, mock(EntityManager.class),
                mock(RubricService.class), new RubricScoreValidator(), new fa.training.assessmentservice.helper.PolicyConfigurationMatcher(JsonMapper.builder().build()));
        service = new AssessmentPolicyServiceImpl(assessments, links, linkMapper, assessmentService,
                policies, versions, policyService, policyMapper, validators.getValidator());
        assessment = new Assessment();
        assessment.setId(UUID.randomUUID());
        assessment.setTenantId(1L);
        assessment.setStatus(AssessmentStatus.PUBLISHED);
        assessment.setVersionNumber(1);
        policy = new ExamPolicy();
        policy.setId(UUID.randomUUID());
        policy.setTenantId(1L);
        policy.setStatus(PolicyStatus.ACTIVE);
        policy.setVersion(4);
        version = new ExamPolicyVersion();
        version.setId(UUID.randomUUID());
        version.setPolicy(policy);
        version.setState(PolicyVersionState.SEALED);
        version.setRevisionNumber(1);
        version.setVersion(2L);
        ExamPolicyRule rule = new ExamPolicyRule();
        rule.setType(PolicyRuleType.ATTEMPT_LIMIT);
        rule.setConfigJson("{\"maxAttempts\":2}");
        rule.setPolicyVersion(version);
        version.getRules().add(rule);
        link = new AssessmentPolicy();
        link.setId(UUID.randomUUID());
        link.setAssessment(assessment);
        link.setPolicyVersion(version);
        when(assessments.findByIdForVersioning(assessment.getId())).thenReturn(Optional.of(assessment));
        when(assessments.findById(assessment.getId())).thenReturn(Optional.of(assessment));
        when(links.findByAssessment_Id(assessment.getId())).thenReturn(Optional.of(link));
        when(policies.findPolicyById(policy.getId())).thenReturn(Optional.of(policy));
        when(versions.findFirstByPolicy_IdOrderByRevisionNumberDesc(policy.getId())).thenReturn(Optional.of(version));
        when(policies.saveAndFlush(policy)).thenAnswer(invocation -> {
            policy.setVersion(policy.getVersion() + 1);
            return policy;
        });
    }

    @Test
    void archivingThroughPublishedAssessmentPreservesItsVersionAndAllSharedLinks() {
        UUID otherId = UUID.randomUUID();
        Assessment other = new Assessment();
        other.setId(otherId);
        other.setStatus(AssessmentStatus.DRAFT);
        AssessmentPolicy shared = new AssessmentPolicy();
        shared.setAssessment(other);
        shared.setPolicyVersion(version);
        when(assessments.findById(otherId)).thenReturn(Optional.of(other));
        when(links.findByAssessment_Id(otherId)).thenReturn(Optional.of(shared));

        AssessmentPolicyDTO result = service.archivePolicy(assessment.getId(), token(4));

        assertEquals(PolicyStatus.ARCHIVED, policy.getStatus());
        assertEquals(assessment.getId(), result.getAssessmentId());
        assertEquals(AssessmentStatus.PUBLISHED, result.getAssessmentStatus());
        assertEquals(5, result.getPolicyMetadataVersion());
        assertEquals(version.getId(), result.getPolicyVersion().getId());
        assertEquals(PolicyVersionState.SEALED, version.getState());
        assertSame(version, link.getPolicyVersion());
        assertSame(version, shared.getPolicyVersion());
        assertEquals(PolicyStatus.ARCHIVED, service.getPolicy(otherId).getPolicyStatus());
        assertEquals(2, service.getPolicy(assessment.getId()).getPolicyVersion().getRules().getFirst().getConfig().get("maxAttempts").asInt());
        verifyNoInteractions(assessmentService, rules);
        verify(links, never()).delete(any(AssessmentPolicy.class));
        verify(links, never()).saveAndFlush(any());
        verify(assessments, never()).saveAndFlush(any());
        verify(policies, never()).delete(any(ExamPolicy.class));
        verify(versions, never()).saveAndFlush(any());
    }

    @Test
    void staleArchiveRequestCannotChangePolicyOrLink() {
        assertThrows(ObjectOptimisticLockingFailureException.class,
                () -> service.archivePolicy(assessment.getId(), token(3)));
        assertEquals(PolicyStatus.ACTIVE, policy.getStatus());
        assertSame(version, link.getPolicyVersion());
        verify(policies, never()).saveAndFlush(any());
        verifyNoInteractions(assessmentService);
    }

    @Test
    void missingLinkAndWrongTenantCannotArchiveAPolicy() {
        assessment.setTenantId(2L);
        assertThrows(AssessmentConflictException.class, () -> service.archivePolicy(assessment.getId(), token(4)));
        when(links.findByAssessment_Id(assessment.getId())).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class, () -> service.archivePolicy(assessment.getId(), token(4)));
        assertEquals(PolicyStatus.ACTIVE, policy.getStatus());
        verify(policies, never()).saveAndFlush(any());
    }

    @Test
    void archivedLinkedPolicyCannotBeRemovedOrReplacedBeforePreparingANewAssessment() {
        policy.setStatus(PolicyStatus.ARCHIVED);
        AssessmentPolicyRequest request = assignment();
        when(versions.findPolicyIdByVersionId(version.getId())).thenReturn(Optional.of(policy.getId()));
        assertThrows(AssessmentConflictException.class, () -> service.assignPolicy(assessment.getId(), request));
        assertThrows(AssessmentConflictException.class, () -> service.removePolicy(assessment.getId()));
        verifyNoInteractions(assessmentService);
        verify(links, never()).delete(any(AssessmentPolicy.class));
        verify(links, never()).saveAndFlush(any());
    }

    @Test
    void archivedPolicyCannotBeAssignedToAnUnlinkedAssessment() {
        policy.setStatus(PolicyStatus.ARCHIVED);
        when(links.findByAssessment_Id(assessment.getId())).thenReturn(Optional.empty());
        when(versions.findPolicyIdByVersionId(version.getId())).thenReturn(Optional.of(policy.getId()));
        when(versions.findVersionById(version.getId())).thenReturn(Optional.of(version));
        assertThrows(AssessmentConflictException.class, () -> service.assignPolicy(assessment.getId(), assignment()));
        verifyNoInteractions(assessmentService);
        verify(links, never()).saveAndFlush(any());
    }

    @Test
    void choosingAnotherActivePolicyCannotBypassAnArchivedExistingLink() {
        policy.setStatus(PolicyStatus.ARCHIVED);
        ExamPolicy other = new ExamPolicy();
        other.setId(UUID.randomUUID());
        other.setStatus(PolicyStatus.ACTIVE);
        UUID otherVersionId = UUID.randomUUID();
        AssessmentPolicyRequest request = assignment();
        request.setPolicyVersionId(otherVersionId);
        when(versions.findPolicyIdByVersionId(otherVersionId)).thenReturn(Optional.of(other.getId()));
        when(policies.findPolicyById(other.getId())).thenReturn(Optional.of(other));
        assertThrows(AssessmentConflictException.class, () -> service.assignPolicy(assessment.getId(), request));
        assertSame(version, link.getPolicyVersion());
        verifyNoInteractions(assessmentService);
        verify(links, never()).saveAndFlush(any());
    }

    @Test
    void activePolicyAssignmentAndRemovalStillUseTheExistingAssessmentFlow() {
        assessment.setStatus(AssessmentStatus.DRAFT);
        version.setState(PolicyVersionState.DRAFT);
        when(links.findByAssessment_Id(assessment.getId())).thenReturn(Optional.empty());
        when(versions.findPolicyIdByVersionId(version.getId())).thenReturn(Optional.of(policy.getId()));
        when(versions.findVersionById(version.getId())).thenReturn(Optional.of(version));
        when(assessmentService.preparePolicyChange(assessment.getId())).thenReturn(assessment);
        when(links.saveAndFlush(any())).thenAnswer(invocation -> invocation.getArgument(0));
        AssessmentPolicyDTO result = service.assignPolicy(assessment.getId(), assignment());
        assertEquals(PolicyVersionState.SEALED, result.getPolicyVersion().getState());
        assertEquals(PolicyStatus.ACTIVE, result.getPolicyStatus());
        assertEquals(4, result.getPolicyMetadataVersion());
        when(links.findByAssessment_Id(assessment.getId())).thenReturn(Optional.of(link));
        assertNull(service.removePolicy(assessment.getId()).getPolicyVersion());
        verify(links).delete(link);
        verify(policies, never()).delete(any(ExamPolicy.class));
    }

    @org.junit.jupiter.params.ParameterizedTest
    @org.junit.jupiter.params.provider.EnumSource(value = AssessmentStatus.class, names = {"DRAFT", "PUBLISHED"})
    void creatingFromAssessmentSealsANewPolicyAndPreservesAssessmentVersioning(AssessmentStatus status) {
        assessment.setStatus(status);
        var created = stubPolicyCreation();
        Assessment target = assessment;
        if (status == AssessmentStatus.PUBLISHED) {
            target = new Assessment(); target.setId(UUID.randomUUID()); target.setStatus(AssessmentStatus.DRAFT);
            target.setVersionNumber(2); target.setTenantId(1L);
        }
        when(assessmentService.preparePolicyChange(assessment.getId())).thenReturn(target);
        when(links.saveAndFlush(any())).thenAnswer(invocation -> invocation.getArgument(0));
        AssessmentPolicyDTO result = service.createAndAssignPolicy(assessment.getId(), newPolicy());
        assertEquals(target.getId(), result.getAssessmentId());
        assertEquals(PolicyVersionState.SEALED, result.getPolicyVersion().getState());
        assertNotEquals(policy.getId(), result.getPolicyVersion().getPolicyId());
        assertEquals("Assessment Policy copy", created.get().getPolicy().getName());
        assertEquals(1, result.getPolicyVersion().getRevisionNumber());
        assertEquals(PolicyVersionState.SEALED, version.getState());
        assertEquals(status, assessment.getStatus());
        verify(assessmentService).preparePolicyChange(assessment.getId());
    }

    @Test
    void creatingFromAssessmentChecksTenantAndArchivedLinkBeforeCreatingData() {
        ExamPolicyDTO request = newPolicy(); request.setTenantId(2L);
        assertThrows(AssessmentConflictException.class, () -> service.createAndAssignPolicy(assessment.getId(), request));
        request.setTenantId(1L); policy.setStatus(PolicyStatus.ARCHIVED);
        assertThrows(AssessmentConflictException.class, () -> service.createAndAssignPolicy(assessment.getId(), request));
        verify(policies, never()).saveAndFlush(any());
        verify(versions, never()).saveAndFlush(any());
    }

    @Test
    void outerTransactionRollsBackPolicyCreationWhenAssessmentVersioningFails() {
        stubPolicyCreation();
        when(assessmentService.preparePolicyChange(assessment.getId())).thenThrow(new AssessmentConflictException("A newer Assessment exists"));
        var manager = mock(org.springframework.transaction.PlatformTransactionManager.class);
        var transaction = new org.springframework.transaction.support.SimpleTransactionStatus();
        when(manager.getTransaction(any())).thenReturn(transaction);
        var proxy = new org.springframework.aop.framework.ProxyFactory(service);
        proxy.addAdvice(new org.springframework.transaction.interceptor.TransactionInterceptor(manager,
                new org.springframework.transaction.annotation.AnnotationTransactionAttributeSource()));
        AssessmentPolicyService transactionalService = (AssessmentPolicyService) proxy.getProxy();
        assertThrows(AssessmentConflictException.class,
                () -> transactionalService.createAndAssignPolicy(assessment.getId(), newPolicy()));
        verify(policies).saveAndFlush(any(ExamPolicy.class));
        verify(manager).rollback(transaction);
        verify(manager, never()).commit(any());
        verify(links, never()).saveAndFlush(any());
        assertSame(version, link.getPolicyVersion());
    }

    private ExamPolicyDTO newPolicy() {
        ExamPolicyDTO request = new ExamPolicyDTO();
        request.setName("Assessment Policy copy"); request.setTenantId(1L);
        request.setOwnerScope(PolicyOwnerScope.ORGANIZATION); request.setRules(java.util.List.of());
        return request;
    }

    private java.util.concurrent.atomic.AtomicReference<ExamPolicyVersion> stubPolicyCreation() {
        var created = new java.util.concurrent.atomic.AtomicReference<ExamPolicyVersion>();
        when(policies.saveAndFlush(any(ExamPolicy.class))).thenAnswer(invocation -> {
            ExamPolicy saved = invocation.getArgument(0); saved.setId(UUID.randomUUID()); return saved;
        });
        when(versions.saveAndFlush(any(ExamPolicyVersion.class))).thenAnswer(invocation -> {
            ExamPolicyVersion saved = invocation.getArgument(0);
            if (saved.getId() == null) saved.setId(UUID.randomUUID());
            created.set(saved); return saved;
        });
        when(versions.findFirstByPolicy_IdOrderByRevisionNumberDesc(any())).thenAnswer(invocation -> java.util.Optional.of(created.get()));
        when(versions.findPolicyIdByVersionId(any())).thenAnswer(invocation -> java.util.Optional.of(created.get().getPolicy().getId()));
        when(versions.findVersionById(any())).thenAnswer(invocation -> java.util.Optional.of(created.get()));
        when(policies.findPolicyById(any())).thenAnswer(invocation -> {
            UUID id = invocation.getArgument(0);
            return java.util.Optional.of(id.equals(policy.getId()) ? policy : created.get().getPolicy());
        });
        return created;
    }

    @Test
    void assessmentArchiveEndpointUsesThePolicyMetadataToken() throws Exception {
        var mvc = MockMvcBuilders.standaloneSetup(new AssessmentPolicyController(service))
                .setControllerAdvice(new GlobalExceptionHandler()).build();
        mvc.perform(post("/api/v1/assessment/" + assessment.getId() + "/policy/archive")
                .contentType(MediaType.APPLICATION_JSON).content("{\"expectedVersion\":4}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assessmentId").value(assessment.getId().toString()))
                .andExpect(jsonPath("$.policyStatus").value("ARCHIVED"))
                .andExpect(jsonPath("$.policyVersion.id").value(version.getId().toString()));
        verifyNoInteractions(assessmentService);
    }

    private AssessmentPolicyRequest assignment() {
        AssessmentPolicyRequest request = new AssessmentPolicyRequest();
        request.setPolicyVersionId(version.getId());
        request.setExpectedVersion(2L);
        return request;
    }

    private VersionTokenRequest token(long value) {
        VersionTokenRequest request = new VersionTokenRequest();
        request.setExpectedVersion(value);
        return request;
    }
}
