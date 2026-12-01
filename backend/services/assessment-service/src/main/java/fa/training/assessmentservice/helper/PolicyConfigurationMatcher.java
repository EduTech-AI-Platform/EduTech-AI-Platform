package fa.training.assessmentservice.helper;

import fa.training.assessmentservice.domain.ExamPolicyVersion;
import fa.training.assessmentservice.dto.request.PolicyRuleRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.Map;
import java.util.TreeMap;

@Component
@RequiredArgsConstructor
public class PolicyConfigurationMatcher {
    private final ObjectMapper objectMapper;

    public boolean matches(List<PolicyRuleRequest> requested, ExamPolicyVersion stored) {
        Map<String, JsonNode> expected = new TreeMap<>();
        for (PolicyRuleRequest rule : requested) {
            expected.put(rule.getType().name(), normalize(rule.getConfig()));
        }
        Map<String, JsonNode> actual = new TreeMap<>();
        for (var rule : stored.getRules()) {
            actual.put(rule.getType().name(), rule.getConfigJson() == null
                    ? null : normalize(objectMapper.readTree(rule.getConfigJson())));
        }
        // Object equality includes every config key but ignores object-key and rule ordering.
        return expected.equals(actual);
    }

    private JsonNode normalize(JsonNode config) {
        return config == null || config.isNull() ? null : config;
    }
}
