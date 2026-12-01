package fa.training.assessmentservice.mapper;

import lombok.RequiredArgsConstructor;
import org.mapstruct.Named;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Component
@RequiredArgsConstructor
public class PolicyJsonMapper {

    private final ObjectMapper objectMapper;

    @Named("readPolicyConfig")
    public JsonNode readPolicyConfig(String configJson) {
        if (configJson == null) {
            return null;
        }

        return objectMapper.readTree(configJson);
    }
}