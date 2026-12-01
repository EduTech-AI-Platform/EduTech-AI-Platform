package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.domain.Assessment;
import fa.training.assessmentservice.domain.AssessmentPolicy;
import fa.training.assessmentservice.dto.AssessmentPolicyDTO;
import fa.training.assessmentservice.dto.request.AssessmentPolicyRequest;
import fa.training.assessmentservice.exception.ResourceNotFoundException;
import fa.training.assessmentservice.mapper.AssessmentPolicyMapper;
import fa.training.assessmentservice.repository.AssessmentPolicyRepository;
import fa.training.assessmentservice.repository.AssessmentRepository;
import fa.training.assessmentservice.service.AssessmentPolicyService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import fa.training.assessmentservice.base.crud.validation.ValidationContext;
import fa.training.assessmentservice.domain.ExamPolicy;
import fa.training.assessmentservice.domain.ExamPolicyVersion;
import fa.training.assessmentservice.dto.request.VersionMutationRequest;
import fa.training.assessmentservice.dto.request.VersionTokenRequest;
import fa.training.assessmentservice.dto.ExamPolicyDTO;
import fa.training.assessmentservice.enums.PolicyStatus;
import fa.training.assessmentservice.enums.PolicyVersionState;
import fa.training.assessmentservice.exception.AssessmentConflictException;
import fa.training.assessmentservice.mapper.ExamPolicyMapper;
import fa.training.assessmentservice.repository.ExamPolicyRepository;
import fa.training.assessmentservice.repository.ExamPolicyVersionRepository;
import fa.training.assessmentservice.service.AssessmentService;
import fa.training.assessmentservice.service.ExamPolicyService;
import jakarta.validation.Validator;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import fa.training.assessmentservice.enums.AssessmentStatus;

import java.util.Optional;
import java.util.UUID;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AssessmentPolicyServiceImpl
        implements AssessmentPolicyService {

    private final AssessmentRepository assessmentRepository;
    private final AssessmentPolicyRepository assessmentPolicyRepository;
    private final AssessmentPolicyMapper assessmentPolicyMapper;
    private final AssessmentService assessmentService;
    private final ExamPolicyRepository policyRepository;
    private final ExamPolicyVersionRepository versionRepository;
    private final ExamPolicyService policyService;
    private final ExamPolicyMapper policyMapper;
    private final Validator validator;

    @Override
    @Transactional(readOnly = true)
    public AssessmentPolicyDTO getPolicy(UUID assessmentId) {
        Assessment assessment = assessmentRepository.findById(assessmentId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Assessment not found")
                );

        Optional<AssessmentPolicy> existing =
                assessmentPolicyRepository.findByAssessment_Id(assessmentId);

        if (existing.isEmpty()) {
            return assessmentPolicyMapper.withoutPolicy(assessment);
        }

        return assessmentPolicyMapper.toResponse(existing.get());
    }

    @Override
    @Transactional
    public AssessmentPolicyDTO assignPolicy(
            UUID assessmentId,
            AssessmentPolicyRequest request
    ) {
        ValidationContext context = new ValidationContext();

        if (request == null) {
            context.add("request", "Request is required");
        } else {
            validator.validate(request).forEach(violation ->
                    context.add(
                            violation.getPropertyPath().toString(),
                            violation.getMessage()
                    )
            );
        }

        context.throwIfErrors();

        Assessment current = assessmentRepository.findByIdForVersioning(assessmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment not found"));
        Optional<AssessmentPolicy> previous = assessmentPolicyRepository.findByAssessment_Id(assessmentId);

        if (!Boolean.TRUE.equals(current.getIsActive())) {
            throw new AssessmentConflictException(
                    "Inactive assessments cannot be assigned a policy"
            );
        }

        UUID policyId = versionRepository
                .findPolicyIdByVersionId(request.getPolicyVersionId())
                .orElseThrow(() ->
                        new ResourceNotFoundException("Policy version not found")
                );

        ExamPolicy policy = lockPoliciesForChange(previous, policyId);

        ExamPolicyVersion policyVersion = versionRepository
                .findVersionById(request.getPolicyVersionId())
                .orElseThrow(() ->
                        new ResourceNotFoundException("Policy version not found")
                );

        if (current.getTenantId() == null
                || !current.getTenantId().equals(policy.getTenantId())) {
            throw new AssessmentConflictException(
                    "Assessment and policy must belong to the same tenant"
            );
        }

        if (policy.getStatus() != PolicyStatus.ACTIVE
                || !Boolean.TRUE.equals(policy.getIsActive())
                || !Boolean.TRUE.equals(policyVersion.getIsActive())) {
            throw new AssessmentConflictException(
                    "Only active policies and versions can be assigned"
            );
        }

        if (policyVersion.getState() != PolicyVersionState.DRAFT
                && policyVersion.getState() != PolicyVersionState.SEALED) {
            throw new AssessmentConflictException(
                    "Policy version must be DRAFT or SEALED"
            );
        }

        if (request.getExpectedVersion().longValue()
                != policyVersion.getVersion()) {
            throw new ObjectOptimisticLockingFailureException(
                    ExamPolicyVersion.class,
                    policyVersion.getId()
            );
        }

        VersionMutationRequest rulesRequest = new VersionMutationRequest();
        rulesRequest.setExpectedVersion(policyVersion.getVersion());
        rulesRequest.setRules(
                policyVersion.getRules().stream()
                        .map(policyMapper::toRuleRequest)
                        .toList()
        );

        policyService.validateRules(rulesRequest);
        policyService.validateScoring(policy.getTenantId(), rulesRequest.getRules());

        Assessment assessment = assessmentService.preparePolicyChange(assessmentId);

        AssessmentPolicy link = assessmentPolicyRepository
                .findByAssessment_Id(assessment.getId())
                .orElseGet(AssessmentPolicy::new);

        link.setAssessment(assessment);
        link.setPolicyVersion(policyVersion);

        if (policyVersion.getState() == PolicyVersionState.DRAFT) {
            policyVersion.setState(PolicyVersionState.SEALED);
            versionRepository.saveAndFlush(policyVersion);
        }

        AssessmentPolicy saved =
                assessmentPolicyRepository.saveAndFlush(link);

        return assessmentPolicyMapper.toResponse(saved);
    }

    @Override
    @Transactional
    public AssessmentPolicyDTO removePolicy(UUID assessmentId) {
        Assessment current = assessmentRepository
                .findByIdForVersioning(assessmentId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Assessment not found")
                );

        if (current.getStatus() != AssessmentStatus.DRAFT
                && current.getStatus() != AssessmentStatus.PUBLISHED) {
            throw new AssessmentConflictException(
                    "Policy can be removed only from draft or published assessments"
            );
        }

        if (!Boolean.TRUE.equals(current.getIsActive())) {
            throw new AssessmentConflictException(
                    "Inactive assessments cannot have their policy changed"
            );
        }

        Optional<AssessmentPolicy> existing =
                assessmentPolicyRepository.findByAssessment_Id(current.getId());

        if (existing.isEmpty()) {
            return assessmentPolicyMapper.withoutPolicy(current);
        }

        lockPoliciesForChange(existing, existing.get().getPolicyVersion().getPolicy().getId());

        Assessment target =
                assessmentService.preparePolicyChange(current.getId());

        if (target.getId().equals(current.getId())) {
            assessmentPolicyRepository.delete(existing.get());
            assessmentPolicyRepository.flush();
        }

        return assessmentPolicyMapper.withoutPolicy(target);
    }

    @Override
    @Transactional
    public AssessmentPolicyDTO archivePolicy(UUID assessmentId, VersionTokenRequest request) {
        Assessment assessment = assessmentRepository.findByIdForVersioning(assessmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment not found"));
        AssessmentPolicy link = assessmentPolicyRepository.findByAssessment_Id(assessmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment has no policy"));
        ExamPolicy policy = link.getPolicyVersion().getPolicy();
        if (assessment.getTenantId() == null || !assessment.getTenantId().equals(policy.getTenantId())) {
            throw new AssessmentConflictException("Assessment and policy must belong to the same tenant");
        }
        ExamPolicyDTO archived = policyService.changeStatus(policy.getId(), PolicyStatus.ARCHIVED, request);
        AssessmentPolicyDTO response = assessmentPolicyMapper.toResponse(link);
        response.setPolicyStatus(archived.getStatus());
        response.setPolicyMetadataVersion(archived.getVersion());
        return response;
    }

    @Override
    @Transactional
    public AssessmentPolicyDTO createAndAssignPolicy(UUID assessmentId, ExamPolicyDTO request) {
        Assessment current = assessmentRepository.findByIdForVersioning(assessmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment not found"));
        if (request == null) {
            ValidationContext context = new ValidationContext();
            context.add("request", "Request is required");
            context.throwIfErrors();
        }
        if (current.getTenantId() == null || !current.getTenantId().equals(request.getTenantId())) {
            throw new AssessmentConflictException("Assessment and policy must belong to the same tenant");
        }
        Optional<AssessmentPolicy> existing = assessmentPolicyRepository.findByAssessment_Id(assessmentId);
        if (existing.isPresent()) {
            lockPoliciesForChange(existing, existing.get().getPolicyVersion().getPolicy().getId());
        }
        ExamPolicyDTO created = policyService.create(request);
        AssessmentPolicyRequest assignment = new AssessmentPolicyRequest();
        assignment.setPolicyVersionId(created.getConfiguration().getId());
        assignment.setExpectedVersion(created.getConfiguration().getVersion());
        // The outer transaction rolls creation back if assignment or Assessment versioning fails.
        return assignPolicy(assessmentId, assignment);
    }

    private ExamPolicy lockPoliciesForChange(Optional<AssessmentPolicy> existing, UUID targetId) {
        UUID previousId = existing.isPresent() ? existing.get().getPolicyVersion().getPolicy().getId() : null;
        List<UUID> ids = new ArrayList<>();
        ids.add(targetId);
        if (previousId != null && !previousId.equals(targetId)) ids.add(previousId);
        // Stable lock order prevents two assessments swapping policies from locking them in reverse order.
        ids.sort(UUID::compareTo);
        ExamPolicy target = null;
        for (UUID id : ids) {
            ExamPolicy policy = policyRepository.findPolicyById(id)
                    .orElseThrow(() -> new ResourceNotFoundException("Policy not found"));
            if (id.equals(previousId) && policy.getStatus() == PolicyStatus.ARCHIVED) {
                throw new AssessmentConflictException("An archived policy link cannot be changed or removed");
            }
            if (id.equals(targetId)) target = policy;
        }
        return target;
    }
}
