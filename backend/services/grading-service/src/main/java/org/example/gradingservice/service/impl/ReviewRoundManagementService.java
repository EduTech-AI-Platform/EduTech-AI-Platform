package org.example.gradingservice.service.impl;

import java.time.Instant;
import java.util.List;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.Objects;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.domain.ReviewRound;
import org.example.gradingservice.domain.ReviewAssignment;
import org.example.gradingservice.domain.SubmissionReviewAssignment;
import org.example.gradingservice.dto.ReviewActor;
import org.example.gradingservice.dto.ReviewRoundResponse;
import org.example.gradingservice.dto.UpdateReviewAssignmentRequest;
import org.example.gradingservice.mapper.ReviewAssignmentManagementMapper;
import org.example.gradingservice.enums.ReviewPermission;
import org.example.gradingservice.enums.ReviewType;
import org.example.gradingservice.exception.ResourceNotFoundException;
import org.example.gradingservice.exception.ReviewConflictException;
import org.example.gradingservice.helper.ReviewPermissionGuard;
import org.example.gradingservice.helper.ReviewAssignmentManagementValidator;
import org.example.gradingservice.helper.ReviewProgressReader;
import org.example.gradingservice.helper.ReviewQueryValidator;
import org.example.gradingservice.repository.ReviewRoundRepository;
import org.example.gradingservice.repository.ReviewAssignmentRepository;
import org.example.gradingservice.repository.SubmissionReviewAssignmentRepository;
import org.example.gradingservice.service.ReviewAssignmentAccessProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ReviewRoundManagementService {
    private final ReviewRoundRepository rounds;
    private final SubmissionReviewAssignmentRepository submissions;
    private final ReviewAssignmentRepository children;
    private final ReviewAssignmentAccessProvider access;
    private final ReviewPermissionGuard permissions;
    private final ReviewQueryValidator validator;
    private final ReviewAssignmentManagementValidator managementValidator;
    private final ReviewProgressReader progress;
    private final ReviewChangeRecorder changes;
    private final ReviewAssignmentManagementMapper mapper;

    @Transactional(readOnly = true)
    public ReviewRoundResponse get(UUID assessmentId, ReviewType type) {
        ReviewActor actor = manager();
        ReviewRound round = rounds.findFirstByTenantIdAndAssessmentIdAndTypeOrderByRoundNumberDesc(actor.getTenantId(), assessmentId, type).orElseThrow(this::missing);
        permissions.require(actor, ReviewPermission.ASSIGN, round.getAssessmentId());
        return response(round, members(round));
    }

    @Transactional
    public ReviewRoundResponse updateDeadline(UUID assessmentId, ReviewType type, UpdateReviewAssignmentRequest request) {
        ReviewActor actor = manager();
        // Serialize allocation, submission and cancellation with the same configuration lock.
        ReviewRound round = rounds.lockConfiguration(actor.getTenantId(), assessmentId, type).orElseThrow(this::missing);
        permissions.require(actor, ReviewPermission.ASSIGN, round.getAssessmentId());
        if (!round.isActive()) throw new ReviewConflictException("Cancelled review configuration cannot be updated");
        managementValidator.deadline(request, round.getCreatedAt());
        List<SubmissionReviewAssignment> assigned = submissions.lockRoundMembers(round.getId(), actor.getTenantId());
        managementValidator.roundMembers(round, assigned);
        List<SubmissionReviewAssignment> editable = new ArrayList<>();
        Map<UUID, List<ReviewAssignment>> lockedChildren = new HashMap<>();
        for (SubmissionReviewAssignment parent : assigned) {
            managementValidator.deadline(request, parent.getAssignedAt());
            List<ReviewAssignment> items = children.findBySubmissionAssignmentIdAndTenantIdAndReviewerIdAndIsActiveTrue(
                    parent.getId(), actor.getTenantId(), parent.getReviewerId());
            items.sort(Comparator.comparing(ReviewAssignment::getId));
            for (ReviewAssignment item : items) children.findForReview(item.getId(), actor.getTenantId(), parent.getReviewerId()).orElseThrow(this::missing);
            managementValidator.children(parent, items);
            lockedChildren.put(parent.getId(), items);
            if (!"SUBMITTED".equals(progress.read(parent).getStatus())) editable.add(parent);
        }
        if (editable.isEmpty()) throw new ReviewConflictException("All assignments are completed; no deadline can be updated");
        // A lost-response retry is a no-op, but a different stale target must not overwrite a newer change.
        if (request.getExpectedVersion() <= round.getManagementVersion()
                && editable.stream().allMatch(parent -> Objects.equals(parent.getDueAt(), request.getDueAt())))
            return response(round, assigned);
        managementValidator.version(request.getExpectedVersion(), round.getManagementVersion());
        Map<String, Object> before = deadlineState(round, assigned);
        for (SubmissionReviewAssignment parent : editable) {
            if (Objects.equals(parent.getDueAt(), request.getDueAt())) continue;
            parent.setDueAt(request.getDueAt());
            parent.setUpdatedBy(actor.getReviewerId());
            parent.setManagementVersion(parent.getManagementVersion() + 1);
            for (ReviewAssignment item : lockedChildren.get(parent.getId())) {
                item.setDueAt(request.getDueAt());
                item.setUpdatedBy(actor.getReviewerId());
            }
        }
        round.setManagementVersion(round.getManagementVersion() + 1);
        changes.recordChange(actor.getTenantId(), round.getId(), actor.getReviewerId(), "REVIEW_CONFIGURATION_DEADLINE_UPDATED",
                Long.toString(round.getManagementVersion()), before, deadlineState(round, assigned),
                Map.of("assessmentId", assessmentId, "type", type, "managementVersion", round.getManagementVersion()));
        return response(round, assigned);
    }

    private Map<String, Object> deadlineState(ReviewRound round, List<SubmissionReviewAssignment> assigned) {
        return Map.of("configuration", response(round, assigned), "assignments",
                assigned.stream().map(parent -> mapper.response(parent, progress.read(parent))).toList());
    }

    @Transactional
    public void cancel(UUID assessmentId, ReviewType type, long expectedVersion) {
        ReviewActor actor = manager();
        // Same order as batch submission: round, parent, children. Hold until commit.
        ReviewRound round = rounds.lockConfiguration(actor.getTenantId(), assessmentId, type).orElseThrow(this::missing);
        permissions.require(actor, ReviewPermission.ASSIGN, round.getAssessmentId());
        if (!round.isActive()) return;
        if (expectedVersion < 0 || expectedVersion != round.getManagementVersion())
            throw new ReviewConflictException("Assessment review configuration has changed; reload before cancellation");
        List<SubmissionReviewAssignment> assigned = submissions.lockRoundMembers(round.getId(), actor.getTenantId());
        managementValidator.roundMembers(round, assigned);
        ReviewRoundResponse before = response(round, assigned);
        for (SubmissionReviewAssignment parent : assigned) {
            List<ReviewAssignment> items = children.findBySubmissionAssignmentIdAndTenantIdAndReviewerId(
                    parent.getId(), actor.getTenantId(), parent.getReviewerId());
            managementValidator.children(parent, items);
            parent.setIsActive(false);
            parent.setUpdatedBy(actor.getReviewerId());
            parent.setManagementVersion(parent.getManagementVersion() + 1);
            for (ReviewAssignment child : items) {
                child.setIsActive(false);
                child.setUpdatedBy(actor.getReviewerId());
            }
        }
        round.setActive(false);
        round.setManagementVersion(round.getManagementVersion() + 1);
        round.setCancelledAt(Instant.now());
        round.setCancelledBy(actor.getReviewerId());
        changes.recordChange(actor.getTenantId(), round.getId(), actor.getReviewerId(), "REVIEW_ROUND_CANCELLED",
                Long.toString(round.getManagementVersion()), before, response(round, assigned),
                Map.of("assessmentId", round.getAssessmentId(), "type", round.getType(), "status", "CANCELLED"));
        // Scores, comments, content and immutable rubric snapshots are intentionally untouched.
    }

    private ReviewActor manager() {
        ReviewActor actor = access.requireAutomaticAssigner();
        validator.validateActor(actor);
        permissions.require(actor, ReviewPermission.ASSIGN, null);
        return actor;
    }
    private List<SubmissionReviewAssignment> members(ReviewRound round) {
        return submissions.findByRoundIdAndTenantIdOrderByIdAsc(round.getId(), round.getTenantId());
    }
    private ReviewRoundResponse response(ReviewRound round, List<SubmissionReviewAssignment> assigned) {
        int reviewed = assigned.stream().mapToInt(parent -> progress.read(parent).getReviewedAnswers()).sum();
        return new ReviewRoundResponse(round.getAssessmentId(), round.getType(), round.isActive(),
                round.getManagementVersion(), round.getCancelledAt(), assigned.size(), reviewed);
    }
    private ResourceNotFoundException missing() { return new ResourceNotFoundException("Assessment review configuration not found"); }
}
