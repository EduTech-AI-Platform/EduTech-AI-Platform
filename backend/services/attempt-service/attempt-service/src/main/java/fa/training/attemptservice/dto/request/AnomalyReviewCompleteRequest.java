package fa.training.attemptservice.dto.request;

import fa.training.attemptservice.enums.AnomalyReviewResult;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record AnomalyReviewCompleteRequest(
        @NotNull(message = "Review result is required")
        AnomalyReviewResult result,
        @NotBlank(message = "Review reason is required")
        String reason
) {}
