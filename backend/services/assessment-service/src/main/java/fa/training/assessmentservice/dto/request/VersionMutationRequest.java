package fa.training.assessmentservice.dto.request;

import fa.training.assessmentservice.dto.request.PolicyRuleRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import fa.training.assessmentservice.enums.PolicyOwnerScope;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class VersionMutationRequest {

    @NotNull(message = "Expected version is required")
    @PositiveOrZero(message = "Expected version must not be negative")
    Long expectedVersion;

    @NotNull(message = "Rules are required")
    List<@NotNull @Valid PolicyRuleRequest> rules;

    @Size(max = 255)
    String name;

    @Size(max = 500)
    String description;

    PolicyOwnerScope ownerScope;

    boolean allowDuplicate;
}
