package fa.training.assessmentservice.service;

import fa.training.assessmentservice.base.crud.service.BaseCrudService;
import fa.training.assessmentservice.dto.ExamPolicyDTO;
import fa.training.assessmentservice.dto.PolicyFilter;
import fa.training.assessmentservice.dto.request.VersionMutationRequest;
import fa.training.assessmentservice.dto.request.VersionTokenRequest;
import fa.training.assessmentservice.dto.request.PolicyRuleRequest;
import fa.training.assessmentservice.dto.PolicyMatchRequest;
import fa.training.assessmentservice.enums.PolicyStatus;
import java.util.List;

import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface ExamPolicyService
        extends BaseCrudService<UUID, ExamPolicyDTO, PolicyFilter> {

    // Validate stored rules for assignment, including historical monitoring configurations.
    void validateRules(VersionMutationRequest request);

    void validateScoring(Long tenantId, List<PolicyRuleRequest> rules);

    ExamPolicyDTO changeStatus(UUID id, PolicyStatus status, VersionTokenRequest request);

    Page<ExamPolicyDTO> getArchived(Pageable pageable, String search, PolicyFilter filter);

    List<ExamPolicyDTO> findMatches(PolicyMatchRequest request);

    ExamPolicyDTO updateVersion(
            UUID policyVersionId,
            VersionMutationRequest request
    );
}
