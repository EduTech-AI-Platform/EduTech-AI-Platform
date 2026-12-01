package org.example.gradingservice.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;
import org.example.gradingservice.enums.ReviewType;
import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
public class CreateReviewAssignmentRequest {
    private UUID submissionAssignmentId;
    @NotNull private UUID answerId;
    @NotNull private UUID reviewerId;
    @NotNull private ReviewType type;
    @NotNull private UUID rubricId;
    @NotNull @Min(1) private Integer versionNumber;
    private Instant dueAt;
}
