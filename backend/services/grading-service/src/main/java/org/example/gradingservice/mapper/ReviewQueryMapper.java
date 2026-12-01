package org.example.gradingservice.mapper;

import org.example.gradingservice.domain.ReviewAssignment;
import org.example.gradingservice.dto.AssignedReviewResponse;
import org.example.gradingservice.dto.ReviewAnswerContent;
import org.example.gradingservice.dto.ReviewSubmissionResponse;
import org.springframework.stereotype.Component;

@Component
public class ReviewQueryMapper {
    public AssignedReviewResponse toAssignedReview(ReviewAssignment assignment) {
        return new AssignedReviewResponse(assignment.getId(), assignment.getAnswerId(), assignment.getType(),
                assignment.getAnswerType(), assignment.getQuestionTitle(), assignment.getAssignedAt(), assignment.getDueAt());
    }

    public ReviewSubmissionResponse toSubmission(ReviewAssignment assignment, ReviewAnswerContent content) {
        // Không trả ownerId, reviewerId, tenantId hoặc dữ liệu tài khoản.
        return new ReviewSubmissionResponse(assignment.getId(), assignment.getAnswerId(), assignment.getType(),
                assignment.getAnswerType(), content.getQuestionContent(), content.getAnswerContent(), content.getLanguage());
    }
}
