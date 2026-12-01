package fa.training.attemptservice.dto.request;

import jakarta.validation.constraints.NotBlank;

public record AnomalyReopenRequest(
        @NotBlank(message = "Reopen reason is required")
        String reason
) {}
