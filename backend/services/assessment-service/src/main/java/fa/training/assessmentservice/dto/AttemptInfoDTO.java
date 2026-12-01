package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.enums.AttemptStatus;

import java.time.Instant;
import java.util.UUID;

public record AttemptInfoDTO(
        UUID id,
        UUID assessmentId,
        Long userId,
        UUID participantId,
        AttemptStatus status,
        Instant startedAt,
        Instant deadlineAt,
        Instant submittedAt
) {
}
