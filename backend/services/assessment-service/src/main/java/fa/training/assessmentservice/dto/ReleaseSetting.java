package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.enums.ReleaseMode;
import jakarta.validation.constraints.NotNull;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.time.Instant;

@Getter
@Setter
@NoArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ReleaseSetting {

    @NotNull(message = "Release mode is required")
    ReleaseMode mode;

    Instant releaseAt;
}