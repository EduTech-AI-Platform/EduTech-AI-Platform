package fa.training.notificationservice.dto;

import fa.training.notificationservice.enums.EmailStatus;

import java.time.Instant;
import java.util.UUID;

public record EmailAttemptDTO(
        UUID id,
        UUID messageId,
        EmailStatus status,
        int attemptCount,
        String lastError,
        Instant sentAt,
        Instant createdAt
) {
}
