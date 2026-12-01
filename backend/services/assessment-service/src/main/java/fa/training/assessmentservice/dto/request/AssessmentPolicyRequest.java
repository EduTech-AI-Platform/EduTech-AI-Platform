package fa.training.assessmentservice.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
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
public class AssessmentPolicyRequest {

    @NotNull(message = "Policy version is required")
    UUID policyVersionId;

    @NotNull(message = "Expected version is required")
    @PositiveOrZero(message = "Expected version must not be negative")
    Long expectedVersion;
}
