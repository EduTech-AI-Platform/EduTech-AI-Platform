package org.example.gradingservice.mapper;

import org.example.gradingservice.domain.ReviewAssignment;
import org.example.gradingservice.domain.ReviewRubricSnapshot;
import org.example.gradingservice.dto.CreateReviewAssignmentResponse;
import org.springframework.stereotype.Component;

@Component
public class ReviewAssignmentMapper {
    public CreateReviewAssignmentResponse toResponse(ReviewAssignment assignment, ReviewRubricSnapshot snapshot) {
        return new CreateReviewAssignmentResponse(assignment.getId(), assignment.getAnswerId(), assignment.getReviewerId(),
                assignment.getType(), snapshot.getSourceRubricId(), snapshot.getSourceVersionNumber(),
                snapshot.getRubricVersionId(), snapshot.getId(), assignment.getDueAt());
    }
}
