package org.example.gradingservice.helper;

import lombok.RequiredArgsConstructor;
import org.example.gradingservice.domain.ReviewAssignment;
import org.example.gradingservice.domain.SubmissionReviewAssignment;
import org.example.gradingservice.dto.ReviewEligibilityContext;
import org.example.gradingservice.enums.ReviewType;
import org.example.gradingservice.exception.ResourceNotFoundException;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.example.gradingservice.repository.SubmissionReviewAssignmentRepository;
import org.example.gradingservice.service.ReviewEligibilityProvider;
import org.example.gradingservice.service.ReviewInstructorProvider;
import java.util.UUID;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class ReviewEligibilityGuard {
    private final ReviewEligibilityProvider provider;
    private final ReviewInstructorProvider instructors;
    private final SubmissionReviewAssignmentRepository submissions;

    public boolean requireEligible(ReviewAssignment assignment) {
        SubmissionReviewAssignment parent = null;
        if (assignment.getSubmissionAssignmentId() != null) {
            parent = submissions.findByIdAndTenantIdAndIsActiveTrue(assignment.getSubmissionAssignmentId(), assignment.getTenantId())
                    .orElseThrow(() -> new ResourceNotFoundException("Submission assignment not found"));
            if (!parent.getReviewerId().equals(assignment.getReviewerId()) || !parent.getOwnerId().equals(assignment.getOwnerId())
                    || parent.getType() != assignment.getType()) throw new ReviewIntegrationUnavailableException("Answer assignment does not match submitted work");
        }
        return require(new ReviewEligibilityContext(assignment.getTenantId(), parent == null ? null : parent.getAssessmentId(),
                parent == null ? null : parent.getSubmissionId(), assignment.getAnswerId(), assignment.getReviewerId(),
                assignment.getOwnerId(), assignment.getType()));
    }

    public boolean requireEligible(SubmissionReviewAssignment assignment) {
        return require(new ReviewEligibilityContext(assignment.getTenantId(), assignment.getAssessmentId(), assignment.getSubmissionId(),
                null, assignment.getReviewerId(), assignment.getOwnerId(), assignment.getType()));
    }

    private boolean require(ReviewEligibilityContext context) {
        if (context.getTenantId() == null || context.getReviewerId() == null || context.getOwnerId() == null || context.getType() == null) {
            throw new ReviewIntegrationUnavailableException("Verified eligibility context is incomplete");
        }
        if (context.getType() == ReviewType.INSTRUCTOR) {
            UUID assessment = context.getAssessmentId();
            if (assessment == null) {
                throw new ReviewIntegrationUnavailableException("Instructor assessment context is missing");
            }
            if (context.getReviewerId().equals(context.getOwnerId()) || !context.getReviewerId().equals(
                    instructors.responsibleInstructor(context.getTenantId(), assessment).getUserId()))
                throw new AccessDeniedException("Only the responsible instructor can grade this work");
            return true;
        }
        boolean own = context.getReviewerId().equals(context.getOwnerId());
        if ((context.getType() == ReviewType.SELF) != own) {
            throw new AccessDeniedException("Reviewer relationship does not match the review type");
        }
        boolean eligible = provider.isEligible(context);
        if (!eligible) throw new AccessDeniedException("Reviewer is no longer eligible for this review");
        return eligible;
    }
}
