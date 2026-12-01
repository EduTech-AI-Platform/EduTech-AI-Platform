package org.example.gradingservice.service.impl;
import java.util.*;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.domain.*;
import org.example.gradingservice.dto.*;
import org.example.gradingservice.exception.ReviewConflictException;
import org.example.gradingservice.repository.ReviewApprovalRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;
@Service @RequiredArgsConstructor
public class ReviewApprovalService {
    private final ReviewApprovalRepository approvals;
    private final JsonMapper json;
    private final ReviewChangeRecorder changes;
    public boolean approved(SubmissionReviewAssignment assignment) {
        return approvals.findByTenantIdAndAssignmentId(assignment.getTenantId(),assignment.getId()).isPresent();
    }
    public List<AnswerReviewResponse> effective(SubmissionReviewAssignment assignment) {
        ReviewApproval approval = approvals.findByTenantIdAndAssignmentId(assignment.getTenantId(),assignment.getId())
                .orElseThrow(() -> new ReviewConflictException("Instructor approval is required before using review results"));
        return json.readValue(approval.getResultsJson(),new TypeReference<List<AnswerReviewResponse>>() {});
    }
    public ReviewApprovalResponse response(SubmissionReviewAssignment assignment, String progress) {
        Optional<ReviewApproval> saved = approvals.findByTenantIdAndAssignmentId(assignment.getTenantId(),assignment.getId());
        if (saved.isEmpty()) return new ReviewApprovalResponse("SUBMITTED".equals(progress) ? "PENDING" : "NOT_SUBMITTED",null,null,List.of());
        ReviewApproval approval = saved.get();
        // Public aliases and identity hiding are applied by the workflow, not stored here.
        return new ReviewApprovalResponse("APPROVED",approval.getApprovedAt(),approval.getReason(),effective(assignment));
    }
    @Transactional
    public void approve(SubmissionReviewAssignment assignment, UUID instructorId, String reason,
            List<AnswerReviewResponse> results, UUID aiDraftId, List<AnswerReviewResponse> originalResults) {
        String payload = json.writeValueAsString(results);
        Optional<ReviewApproval> previous = approvals.findByTenantIdAndAssignmentId(assignment.getTenantId(),assignment.getId());
        if (previous.isPresent()) {
            if (previous.get().getInstructorId().equals(instructorId) && previous.get().getResultsJson().equals(payload)
                    && previous.get().getReason().equals(reason) && Objects.equals(previous.get().getAiDraftId(),aiDraftId)) return;
            throw new ReviewConflictException("Approved reviews are immutable; use the published-grade adjustment process");
        }
        ReviewApproval approval = new ReviewApproval();
        approval.setId(UUID.randomUUID()); approval.setTenantId(assignment.getTenantId()); approval.setAssignmentId(assignment.getId());
        approval.setInstructorId(instructorId); approval.setApprovedAt(Instant.now()); approval.setAssignmentVersion(assignment.getManagementVersion());
        approval.setReason(reason); approval.setResultsJson(payload); approval.setAiDraftId(aiDraftId);
        approvals.save(approval);
        changes.record(assignment.getTenantId(),assignment.getId(),instructorId,"REVIEW_APPROVED",originalResults == null ? null : Map.of("status","PENDING","results",originalResults),
                Map.of("reason",reason,"results",results),Map.of("assignmentId",assignment.getId(),"status","APPROVED"));
    }
}
