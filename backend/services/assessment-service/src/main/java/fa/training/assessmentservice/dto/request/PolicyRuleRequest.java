package fa.training.assessmentservice.dto.request;

import fa.training.assessmentservice.enums.PolicyRuleType;
import jakarta.validation.constraints.NotNull;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import tools.jackson.databind.JsonNode;

@Getter
@Setter
@NoArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class PolicyRuleRequest {

    @NotNull(message = "Policy rule type is required")
    PolicyRuleType type;

    JsonNode config;
}
