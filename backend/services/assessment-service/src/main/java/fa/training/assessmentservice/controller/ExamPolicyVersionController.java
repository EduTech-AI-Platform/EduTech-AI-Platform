package fa.training.assessmentservice.controller;

import fa.training.assessmentservice.dto.ExamPolicyDTO;
import fa.training.assessmentservice.dto.request.VersionMutationRequest;
import fa.training.assessmentservice.service.ExamPolicyService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/exam-policy-versions")
@Tag(name = "Exam Policy", description = "APIs for managing exam policies")
public class ExamPolicyVersionController {

    private final ExamPolicyService policyService;

    @PutMapping("/{policyVersionId}")
    @Operation(summary = "Save a draft or create a separate named Policy from a sealed configuration",
            description = "Send all rules and expectedVersion. SEALED input requires a new name. Duplicate content requires explicit allowDuplicate confirmation; the original Policy stays unchanged.")
    public ResponseEntity<ExamPolicyDTO> updateVersion(
            @PathVariable UUID policyVersionId,
            @Valid @RequestBody VersionMutationRequest request
    ) {
        return ResponseEntity.ok(policyService.updateVersion(policyVersionId, request));
    }
}
