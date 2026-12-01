package org.example.gradingservice.service.impl;

import java.time.Instant;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.domain.*;
import org.example.gradingservice.dto.*;
import org.example.gradingservice.enums.ReviewType;
import org.example.gradingservice.exception.*;
import org.example.gradingservice.helper.AnswerReviewValidator;
import org.example.gradingservice.helper.ReviewEligibilityGuard;
import org.example.gradingservice.helper.ReviewQueryValidator;
import org.example.gradingservice.repository.ReviewAssignmentRepository;
import org.example.gradingservice.repository.ReviewRubricSnapshotRepository;
import org.example.gradingservice.service.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AssignedReviewWorkflowService {
    private final ReviewEligibilityGuard eligibility;
    private final ReviewAssignmentRepository assignments;
    private final ReviewRubricSnapshotRepository snapshots;
    private final ReviewActorProvider actors;
    private final ReviewAnswerProvider answers;
    private final ReviewQueryValidator queryValidator;
    private final AnswerReviewValidator validator;
    private final AnswerReviewService reviews;

    @Transactional(readOnly = true)
    public ReviewRubricResponse getRubric(UUID assignmentId) {
        ReviewSubmissionContext context = context(findAssigned(assignmentId, false));
        validator.validateSnapshot(context);
        return new ReviewRubricResponse(assignmentId, context.getAnswerId(),
                context.getAssignedType(),
                context.getRubricVersionId(), context.getRubricSnapshotId(), context.isReviewWindowOpen(), context.getCriteria());
    }

    @Transactional
    public AnswerReviewResponse submit(UUID assignmentId, SubmitAnswerReviewRequest request) {
        validator.validateRequest(request);
        // Khóa phân công trong cùng transaction lưu review, tuần tự hóa submit đồng thời.
        return reviews.submit(request, context(findAssigned(assignmentId, true)));
    }

    private ReviewActor actor() {
        ReviewActor actor = actors.currentReviewer();
        queryValidator.validateActor(actor);
        return actor;
    }

    private ReviewAssignment findAssigned(UUID id, boolean lock) {
        ReviewActor actor = actor();
        return (lock ? assignments.findForReview(id, actor.getTenantId(), actor.getReviewerId())
                : assignments.findByIdAndTenantIdAndReviewerIdAndIsActiveTrue(id, actor.getTenantId(), actor.getReviewerId()))
                .orElseThrow(() -> new ResourceNotFoundException("Assigned review not found"));
    }

    private ReviewSubmissionContext context(ReviewAssignment assignment) {
        boolean eligible = eligibility.requireEligible(assignment);
        queryValidator.validateContent(assignment, answers.load(assignment.getTenantId(), assignment.getAnswerId()));
        ReviewRubricSnapshot snapshot = snapshots.findByAssignment_IdAndTenantId(assignment.getId(), assignment.getTenantId())
                .orElseThrow(() -> new ReviewIntegrationUnavailableException("Assigned rubric snapshot is not configured yet"));
        ReviewSubmissionContext context = new ReviewSubmissionContext();
        context.setAssignmentId(assignment.getId());
        context.setTenantId(assignment.getTenantId());
        context.setReviewerId(assignment.getReviewerId());
        context.setOwnerId(assignment.getOwnerId());
        context.setAnswerId(assignment.getAnswerId());
        context.setAnswerType(assignment.getAnswerType());
        context.setAssignedType(assignment.getType());
        context.setEligible(eligible);
        Instant now = Instant.now();
        context.setReviewWindowOpen(!now.isBefore(assignment.getAssignedAt())
                && (assignment.getDueAt() == null || now.isBefore(assignment.getDueAt())));
        context.setRubricVersionId(snapshot.getRubricVersionId());
        context.setRubricSnapshotId(snapshot.getId());
        context.setCriteria(snapshot.getCriteria().stream().map(source -> {
            if (!assignment.getTenantId().equals(source.getTenantId())) {
                throw new ReviewIntegrationUnavailableException("Rubric criterion tenant does not match assignment");
            }
            ReviewSubmissionContext.CriterionSnapshot criterion = new ReviewSubmissionContext.CriterionSnapshot();
            criterion.setCriterionId(source.getId());
            criterion.setName(source.getName());
            criterion.setDescription(source.getDescription());
            criterion.setDisplayOrder(source.getDisplayOrder());
            criterion.setMaxScore(source.getMaxScore());
            return criterion;
        }).toList());
        return context;
    }
}
