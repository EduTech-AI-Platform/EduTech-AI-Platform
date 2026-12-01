package org.example.gradingservice.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import java.util.List;
import java.util.UUID;
import org.example.gradingservice.enums.ReviewType;

@Getter
@AllArgsConstructor
public class ReviewRubricResponse {
    private UUID assignmentId;
    private UUID answerId;
    private ReviewType type;
    private UUID rubricVersionId;
    private UUID rubricSnapshotId;
    private boolean canSubmit;
    private List<ReviewSubmissionContext.CriterionSnapshot> criteria;
}
