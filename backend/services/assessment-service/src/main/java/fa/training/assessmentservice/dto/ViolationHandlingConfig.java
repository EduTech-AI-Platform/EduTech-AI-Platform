package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.enums.ViolationAction;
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
public class ViolationHandlingConfig {

    @NotNull(message = "Violation action is required")
    ViolationAction action;

    @NotNull(message = "Violation threshold is required")
    @Positive(message = "Violation threshold must be greater than zero")
    Integer threshold;
}