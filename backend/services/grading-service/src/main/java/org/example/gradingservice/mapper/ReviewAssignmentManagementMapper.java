package org.example.gradingservice.mapper;

import org.example.gradingservice.domain.SubmissionReviewAssignment;
import org.example.gradingservice.dto.ReviewAssignmentManagementResponse;
import org.example.gradingservice.dto.ReviewProgress;
import org.springframework.stereotype.Component;

@Component
public class ReviewAssignmentManagementMapper {
    public ReviewAssignmentManagementResponse response(SubmissionReviewAssignment assignment, ReviewProgress progress) {
        ReviewAssignmentManagementResponse result = new ReviewAssignmentManagementResponse(assignment.getId(), assignment.getDueAt(),
                Boolean.TRUE.equals(assignment.getIsActive()), assignment.getManagementVersion(),
                !Boolean.TRUE.equals(assignment.getIsActive()) ? "CANCELLED" : progress.getStatus(), progress.getReviewedAnswers());
        return result;
    }
}
