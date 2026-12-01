package org.example.gradingservice.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.Digits;
import java.math.BigDecimal;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
public class ReviewCriterionRequest {

    @NotNull(message = "Criterion ID is required")
    private UUID criterionId;

    @NotNull(message = "Score is required")
    @DecimalMin(value = "0", message = "Score must not be negative")
    @DecimalMax(value = "10", message = "Score must not exceed 10")
    @Digits(integer = 2, fraction = 2, message = "Score supports at most 2 decimal places")
    private BigDecimal score;

    @NotBlank(message = "A comment is required for every criterion")
    @Size(max = 2000, message = "Comment must not exceed 2000 characters")
    private String comment;
}
