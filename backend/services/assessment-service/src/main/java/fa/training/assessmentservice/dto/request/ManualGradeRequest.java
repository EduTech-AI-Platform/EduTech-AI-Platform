package fa.training.assessmentservice.dto.request;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record ManualGradeRequest(
        @NotNull @DecimalMin("0.00") @Digits(integer = 6, fraction = 2) BigDecimal score,
        @Size(max = 2000) String comment,
        @Size(max = 500) String reason,
        @Min(0) int expectedVersion
) {
}
