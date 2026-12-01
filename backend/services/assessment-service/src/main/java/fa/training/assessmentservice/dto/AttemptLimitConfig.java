package fa.training.assessmentservice.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@NoArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class AttemptLimitConfig {

    @NotNull(message = "Maximum attempts is required")
    @Positive(message = "Maximum attempts must be greater than zero")
    Integer maxAttempts;
}
