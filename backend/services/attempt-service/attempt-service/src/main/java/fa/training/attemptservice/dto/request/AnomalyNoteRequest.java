package fa.training.attemptservice.dto.request;

import jakarta.validation.constraints.NotBlank;

public record AnomalyNoteRequest(
        @NotBlank(message = "Note is required")
        String note
) {}
