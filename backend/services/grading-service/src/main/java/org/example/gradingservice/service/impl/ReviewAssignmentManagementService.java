package org.example.gradingservice.service.impl;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.domain.ReviewAssignment;
import org.example.gradingservice.domain.SubmissionReviewAssignment;
import org.example.gradingservice.dto.ReviewActor;
import org.example.gradingservice.dto.ReviewAssignmentManagementResponse;
import org.example.gradingservice.dto.ReviewProgress;
import org.example.gradingservice.dto.UpdateReviewAssignmentRequest;
import org.example.gradingservice.enums.ReviewPermission;
import org.example.gradingservice.exception.ResourceNotFoundException;
import org.example.gradingservice.exception.ReviewConflictException;
import org.example.gradingservice.helper.ReviewAssignmentManagementValidator;
import org.example.gradingservice.helper.ReviewPermissionGuard;
import org.example.gradingservice.helper.ReviewProgressReader;
import org.example.gradingservice.helper.ReviewQueryValidator;
import org.example.gradingservice.mapper.ReviewAssignmentManagementMapper;
import org.example.gradingservice.repository.ReviewAssignmentRepository;
import org.example.gradingservice.repository.SubmissionReviewAssignmentRepository;
import org.example.gradingservice.service.ReviewAssignmentAccessProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ReviewAssignmentManagementService {
    private final ReviewAssignmentAccessProvider access;
    private final ReviewPermissionGuard permissions;
    private final ReviewQueryValidator actorValidator;
    private final ReviewAssignmentManagementValidator validator;
    private final ReviewAssignmentManagementMapper mapper;
    private final ReviewProgressReader progress;
    private final SubmissionReviewAssignmentRepository submissions;
    private final ReviewAssignmentRepository children;
    private final ReviewChangeRecorder changes;

    @Transactional(readOnly = true)
    public ReviewAssignmentManagementResponse get(UUID id) {
        ReviewActor actor = manager();
        SubmissionReviewAssignment parent = submissions.findByIdAndTenantId(id, actor.getTenantId()).orElseThrow(this::missing);
        permissions.require(actor, ReviewPermission.ASSIGN, parent.getAssessmentId());
        return mapper.response(parent, progress.read(parent));
    }

    @Transactional
    public ReviewAssignmentManagementResponse update(UUID id, UpdateReviewAssignmentRequest request) {
        ReviewActor actor = manager();
        SubmissionReviewAssignment parent = lock(id, actor);
        if (!active(parent)) throw new ReviewConflictException("Cancelled assignment cannot be updated");
        validator.deadline(request, parent.getAssignedAt());
        List<ReviewAssignment> assigned = lockChildren(parent);
        ReviewProgress current = progress.read(parent);
        if ("SUBMITTED".equals(current.getStatus())) throw new ReviewConflictException("Completed assignment is read-only");
        // Same target is a no-op after a lost response; never overwrite a different concurrent update.
        if (request.getExpectedVersion() <= parent.getManagementVersion() && Objects.equals(request.getDueAt(), parent.getDueAt()))
            return mapper.response(parent, current);
        validator.version(request.getExpectedVersion(), parent.getManagementVersion());
        ReviewAssignmentManagementResponse before = mapper.response(parent, current);
        parent.setDueAt(request.getDueAt());
        parent.setUpdatedBy(actor.getReviewerId());
        parent.setManagementVersion(parent.getManagementVersion() + 1);
        for (ReviewAssignment child : assigned) { child.setDueAt(request.getDueAt()); child.setUpdatedBy(actor.getReviewerId()); }
        ReviewAssignmentManagementResponse after = mapper.response(parent, progress.read(parent));
        record(actor, parent, "REVIEW_ASSIGNMENT_UPDATED", before, after);
        return after;
    }

    private ReviewActor manager() {
        ReviewActor actor = access.requireAutomaticAssigner();
        actorValidator.validateActor(actor);
        permissions.require(actor, ReviewPermission.ASSIGN, null);
        return actor;
    }
    private SubmissionReviewAssignment lock(UUID id, ReviewActor actor) {
        SubmissionReviewAssignment parent = submissions.lockForManagement(id, actor.getTenantId()).orElseThrow(this::missing);
        permissions.require(actor, ReviewPermission.ASSIGN, parent.getAssessmentId());
        return parent;
    }
    private List<ReviewAssignment> lockChildren(SubmissionReviewAssignment parent) {
        List<ReviewAssignment> assigned = children.findBySubmissionAssignmentIdAndTenantIdAndReviewerIdAndIsActiveTrue(
                parent.getId(), parent.getTenantId(), parent.getReviewerId());
        for (ReviewAssignment child : assigned) children.findForReview(child.getId(), parent.getTenantId(), parent.getReviewerId()).orElseThrow(this::missing);
        validator.children(parent, assigned);
        return assigned;
    }
    private void record(ReviewActor actor, SubmissionReviewAssignment parent, String action,
            ReviewAssignmentManagementResponse before, ReviewAssignmentManagementResponse after) {
        changes.recordChange(actor.getTenantId(), parent.getId(), actor.getReviewerId(), action,
                Long.toString(parent.getManagementVersion()), before, after,
                Map.of("assignmentId", parent.getId(), "assessmentId", parent.getAssessmentId(),
                        "managementVersion", parent.getManagementVersion(), "status", after.getStatus()));
    }
    private boolean active(SubmissionReviewAssignment parent) { return Boolean.TRUE.equals(parent.getIsActive()); }
    private ResourceNotFoundException missing() { return new ResourceNotFoundException("Review assignment not found"); }
}
