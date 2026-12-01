package fa.training.attemptservice.dto.request;

import com.fasterxml.jackson.databind.JsonNode;
import fa.training.attemptservice.enums.ExamDecisionType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.UUID;

public record ExamAttemptDecisionRequest(
        @NotNull(message = "Decision type is required")
        ExamDecisionType decisionType,
        @NotBlank(message = "Decision reason is required")
        String reason,
        JsonNode decisionDetails,
        @NotEmpty(message = "At least one reviewed anomaly signal is required")
        List<@NotNull UUID> signalIds
) {}
