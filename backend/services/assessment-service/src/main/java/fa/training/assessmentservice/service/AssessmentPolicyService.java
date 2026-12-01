package fa.training.assessmentservice.service;

import fa.training.assessmentservice.dto.AssessmentPolicyDTO;
import fa.training.assessmentservice.dto.request.AssessmentPolicyRequest;
import fa.training.assessmentservice.dto.request.VersionTokenRequest;
import fa.training.assessmentservice.dto.ExamPolicyDTO;

import java.util.UUID;

public interface AssessmentPolicyService {

    AssessmentPolicyDTO getPolicy(UUID assessmentId);

    AssessmentPolicyDTO assignPolicy(
            UUID assessmentId,
            AssessmentPolicyRequest request
    );

    AssessmentPolicyDTO removePolicy(UUID assessmentId);

    AssessmentPolicyDTO archivePolicy(UUID assessmentId, VersionTokenRequest request);

    AssessmentPolicyDTO createAndAssignPolicy(UUID assessmentId, ExamPolicyDTO request);
}
