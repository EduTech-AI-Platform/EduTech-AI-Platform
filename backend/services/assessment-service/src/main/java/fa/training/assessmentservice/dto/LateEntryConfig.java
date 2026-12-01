package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.enums.LateEntryMode;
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
public class LateEntryConfig {

    @NotNull(message = "Late entry mode is required")
    LateEntryMode mode;

    @Positive(message = "Grace minutes must be greater than zero")
    Integer graceMinutes;
}