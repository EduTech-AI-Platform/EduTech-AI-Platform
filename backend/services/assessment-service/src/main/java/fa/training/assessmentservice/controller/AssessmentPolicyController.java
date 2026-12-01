package fa.training.assessmentservice.controller;

import fa.training.assessmentservice.dto.AssessmentPolicyDTO;
import fa.training.assessmentservice.dto.request.AssessmentPolicyRequest;
import fa.training.assessmentservice.dto.request.VersionTokenRequest;
import fa.training.assessmentservice.dto.ExamPolicyDTO;
import org.springframework.web.bind.annotation.PostMapping;
import fa.training.assessmentservice.service.AssessmentPolicyService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/assessment/{assessmentId}/policy")
@Tag(
        name = "Assessment Policy",
        description = "APIs for managing assessment policy links"
)
public class AssessmentPolicyController {

    private final AssessmentPolicyService policyService;

    @PostMapping("/configuration")
    public ResponseEntity<AssessmentPolicyDTO> createAndAssignPolicy(@PathVariable UUID assessmentId,
            @RequestBody ExamPolicyDTO request) {
        return ResponseEntity.ok(policyService.createAndAssignPolicy(assessmentId, request));
    }

    @PostMapping("/archive")
    public ResponseEntity<AssessmentPolicyDTO> archivePolicy(@PathVariable UUID assessmentId,
            @Valid @RequestBody VersionTokenRequest request) {
        return ResponseEntity.ok(policyService.archivePolicy(assessmentId, request));
    }

    @GetMapping
    public ResponseEntity<AssessmentPolicyDTO> getPolicy(
            @PathVariable UUID assessmentId
    ) {
        return ResponseEntity.ok(
                policyService.getPolicy(assessmentId)
        );
    }

    @PutMapping
    public ResponseEntity<AssessmentPolicyDTO> assignPolicy(
            @PathVariable UUID assessmentId,
            @Valid @RequestBody AssessmentPolicyRequest request
    ) {
        return ResponseEntity.ok(
                policyService.assignPolicy(assessmentId, request)
        );
    }

    @DeleteMapping
    public ResponseEntity<AssessmentPolicyDTO> removePolicy(
            @PathVariable UUID assessmentId
    ) {
        return ResponseEntity.ok(
                policyService.removePolicy(assessmentId)
        );
    }
}
