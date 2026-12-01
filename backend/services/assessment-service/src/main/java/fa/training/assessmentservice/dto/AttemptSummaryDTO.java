package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.enums.AttemptStatus;
import fa.training.assessmentservice.enums.AttemptSubmitReason;

import java.time.Instant;
import java.util.UUID;

public record AttemptSummaryDTO(
        UUID id,
        int attemptNumber,
        AttemptStatus status,
        AttemptSubmitReason submitReason,
        Instant startedAt,
        Instant deadlineAt,
        Instant submittedAt
) {
}
