package fa.training.assessmentservice.dto.response;

import fa.training.assessmentservice.enums.PolicyRuleType;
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
public class PolicyRuleResponse {

    PolicyRuleType type;

    JsonNode config;
}
