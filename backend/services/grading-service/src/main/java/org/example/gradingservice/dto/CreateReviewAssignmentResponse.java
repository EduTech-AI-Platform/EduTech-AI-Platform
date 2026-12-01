package org.example.gradingservice.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import org.example.gradingservice.enums.ReviewType;
import java.time.Instant;
import java.util.UUID;

@Getter
@AllArgsConstructor
public class CreateReviewAssignmentResponse {
    private UUID assignmentId;
    private UUID answerId;
    private UUID reviewerId;
    private ReviewType type;
    private UUID rubricId;
    private Integer versionNumber;
    private UUID rubricVersionId;
    private UUID rubricSnapshotId;
    private Instant dueAt;
}
