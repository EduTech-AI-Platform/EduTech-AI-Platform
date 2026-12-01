package fa.training.assessmentservice.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public record CreateInviteLinkRequest(
        @NotBlank
        @Size(max = 100)
        @Pattern(regexp = "^[\\p{L}\\p{N}_ -]+$", message = "Use letters, digits, spaces, hyphens and underscores only")
        String name,
        Instant startsAt,
        Instant endsAt,
        @Min(1) @Max(5000) Integer maxParticipants
) {
}
