package org.example.gradingservice.helper;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.HashMap;
import java.util.Objects;
import java.util.UUID;
import org.example.gradingservice.base.crud.validation.ValidationContext;
import org.example.gradingservice.domain.ReviewAssignment;
import org.example.gradingservice.domain.ReviewRound;
import org.example.gradingservice.domain.SubmissionReviewAnswer;
import org.example.gradingservice.domain.SubmissionReviewAssignment;
import org.example.gradingservice.dto.UpdateReviewAssignmentRequest;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.example.gradingservice.exception.ReviewConflictException;
import org.springframework.stereotype.Component;

@Component
public class ReviewAssignmentManagementValidator {
    public void deadline(UpdateReviewAssignmentRequest request, Instant assignedAt) {
        ValidationContext errors = new ValidationContext();
        if (request == null || request.getExpectedVersion() == null || request.getExpectedVersion() < 0)
            errors.add("expectedVersion", "A non-negative management version is required");
        if (request == null || !request.isDueAtProvided()) errors.add("dueAt", "Provide dueAt explicitly; null removes the deadline");
        else if (request.getDueAt() != null && (!request.getDueAt().isAfter(Instant.now()) || !request.getDueAt().isAfter(assignedAt)))
            errors.add("dueAt", "Deadline must be in the future and after allocation");
        errors.throwIfErrors();
    }

    public void children(SubmissionReviewAssignment parent, List<ReviewAssignment> children) {
        Map<UUID, ReviewAssignment> available = new HashMap<>();
        for (ReviewAssignment child : children) {
            if (!parent.getOwnerId().equals(child.getOwnerId()) || parent.getType() != child.getType()
                    || !Objects.equals(parent.getDueAt(), child.getDueAt()) || available.put(child.getAnswerId(), child) != null)
                throw inconsistent();
        }
        int expected = 0;
        for (SubmissionReviewAnswer answer : parent.getAnswers()) {
            if (!SubmissionPeerReviewPlanner.isReviewable(answer.getAnswerType())) continue;
            expected++;
            ReviewAssignment child = available.remove(answer.getAnswerId());
            if (child == null || child.getAnswerType() != answer.getAnswerType()) throw inconsistent();
        }
        if (expected == 0 || !available.isEmpty()) throw inconsistent();
    }

    public void roundMembers(ReviewRound round, List<SubmissionReviewAssignment> members) {
        if (members.isEmpty()) throw inconsistent();
        for (SubmissionReviewAssignment parent : members) {
            if (!Objects.equals(parent.getRoundId(), round.getId()) || !Objects.equals(parent.getTenantId(), round.getTenantId())
                    || !Objects.equals(parent.getAssessmentId(), round.getAssessmentId()) || parent.getType() != round.getType()
                    || !Objects.equals(parent.getRubricId(), round.getRubricId()) || !Objects.equals(parent.getVersionNumber(), round.getVersionNumber())
                    || parent.isAnonymous() != round.isAnonymous() || Boolean.TRUE.equals(parent.getIsActive()) != round.isActive()) throw inconsistent();
        }
    }

    public void version(long expected, long actual) {
        if (expected < 0 || expected != actual) throw new ReviewConflictException("Assignment changed; refresh management data before retrying");
    }
    private ReviewIntegrationUnavailableException inconsistent() {
        return new ReviewIntegrationUnavailableException("Submitted work and its answer assignments are inconsistent");
    }
}
