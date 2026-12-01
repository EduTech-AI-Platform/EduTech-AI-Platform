package org.example.gradingservice.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.example.gradingservice.enums.ReviewType;

import java.util.List;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
public class SubmitAnswerReviewRequest {

    @NotNull(message = "Request ID is required")
    private UUID requestId;

    @NotNull(message = "Answer ID is required")
    private UUID answerId;

    @NotNull(message = "Review type is required")
    private ReviewType type;

    @Valid
    @NotNull(message = "Criteria are required")
    private List<@NotNull(message = "Criterion must not be null") ReviewCriterionRequest> criteria;
}