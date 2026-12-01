package org.example.gradingservice.config;

import lombok.Getter;
import lombok.Setter;
import org.example.gradingservice.enums.MultipleChoiceMode;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Getter
@Setter
@Component
@ConfigurationProperties(prefix = "app.grading")
public class GradingProperties {
    private MultipleChoiceMode multipleChoiceMode = MultipleChoiceMode.ALL_OR_NOTHING;
}
