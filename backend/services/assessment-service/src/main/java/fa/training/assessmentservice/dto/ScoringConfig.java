package fa.training.assessmentservice.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ScoringConfig {
    @NotNull(message = "Rubric ID is required")
    UUID rubricId;

    @NotNull(message = "Rubric version number is required")
    @Positive(message = "Rubric version number must be positive")
    Integer versionNumber;
}
