package org.example.gradingservice.helper;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.HashMap;
import java.util.Set;
import java.util.HashSet;
import java.util.UUID;
import org.example.gradingservice.enums.ReviewAnswerType;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.domain.AnswerReview;
import org.example.gradingservice.domain.ReviewAssignment;
import org.example.gradingservice.domain.SubmissionReviewAssignment;
import org.example.gradingservice.dto.ReviewProgress;
import org.example.gradingservice.repository.AnswerReviewRepository;
import org.example.gradingservice.repository.ReviewAssignmentRepository;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class ReviewProgressReader {
    private final ReviewAssignmentRepository assignments;
    private final AnswerReviewRepository reviews;

    public ReviewProgress read(SubmissionReviewAssignment parent) {
        List<ReviewAssignment> children = assignments.findBySubmissionAssignmentIdAndTenantIdAndReviewerId(
                parent.getId(), parent.getTenantId(), parent.getReviewerId());
        Map<UUID, ReviewAnswerType> expectedAnswers = new HashMap<>();
        parent.getAnswers().stream().filter(answer -> SubmissionPeerReviewPlanner.isReviewable(answer.getAnswerType()))
                .forEach(answer -> expectedAnswers.put(answer.getAnswerId(), answer.getAnswerType()));
        int expected = expectedAnswers.size();
        if (expected == 0 || children.size() != expected) throw inconsistent();
        Set<UUID> seen = new HashSet<>();
        int completed = 0;
        Instant latest = null;
        for (ReviewAssignment child : children) {
            if (expectedAnswers.get(child.getAnswerId()) != child.getAnswerType() || !seen.add(child.getAnswerId())
                    || !parent.getOwnerId().equals(child.getOwnerId()) || parent.getType() != child.getType()) throw inconsistent();
            AnswerReview review = reviews.findFirstByTenantIdAndAssignmentId(parent.getTenantId(), child.getId()).orElse(null);
            if (review != null) {
                completed++;
                if (latest == null || latest.isBefore(review.getSubmittedAt())) latest = review.getSubmittedAt();
            }
        }
        ReviewProgress result = progress(expected, completed, parent.getDueAt(), latest, false);
        if (!Boolean.TRUE.equals(parent.getIsActive())) return new ReviewProgress("CANCELLED", expected, completed, Math.max(0, expected - completed), result.getSubmittedAt());
        return result;
    }

    public ReviewProgress read(ReviewAssignment legacy) {
        AnswerReview saved = reviews.findFirstByTenantIdAndAssignmentId(legacy.getTenantId(), legacy.getId()).orElse(null);
        return progress(1, saved == null ? 0 : 1, legacy.getDueAt(), saved == null ? null : saved.getSubmittedAt(), true);
    }

    private ReviewProgress progress(int total, int completed, Instant due, Instant latest, boolean legacy) {
        String status;
        if (total > 0 && completed == total) status = "SUBMITTED";
        else if (legacy) status = "LEGACY_READ_ONLY";
        else if (due != null && !Instant.now().isBefore(due)) status = "OVERDUE";
        else status = completed == 0 ? "ASSIGNED" : "PARTIALLY_SUBMITTED";
        return new ReviewProgress(status, total, completed, Math.max(0, total - completed),
                "SUBMITTED".equals(status) ? latest : null);
    }
    private ReviewIntegrationUnavailableException inconsistent() {
        return new ReviewIntegrationUnavailableException("Submission review progress data is inconsistent");
    }

}
