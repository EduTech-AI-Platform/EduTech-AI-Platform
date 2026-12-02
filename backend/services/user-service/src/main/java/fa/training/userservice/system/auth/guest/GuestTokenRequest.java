package fa.training.userservice.system.auth.guest;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.UUID;

public record GuestTokenRequest(

        @NotNull(message = "participantId is required")
        UUID participantId,

        @NotNull(message = "assessmentId is required")
        UUID assessmentId,

        @Min(value = 0, message = "generation must not be negative")
        int generation,

        @NotNull(message = "expiresAt is required")
        Instant expiresAt
) {
}
