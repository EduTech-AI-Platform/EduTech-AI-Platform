package fa.training.assessmentservice.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

public record CreateCandidateGroupRequest(
        @NotBlank
        @Size(max = 100)
        @Pattern(regexp = "^[\\p{L}\\p{N}_ -]+$", message = "Use letters, digits, spaces, hyphens and underscores only")
        String name,
        @NotNull UUID assessmentId,
        @NotNull Instant startsAt,
        @NotNull Instant endsAt
) {
}
