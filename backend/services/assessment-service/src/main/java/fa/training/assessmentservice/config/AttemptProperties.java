package fa.training.assessmentservice.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.time.Duration;

@ConfigurationProperties(prefix = "app.attempt")
public record AttemptProperties(@DefaultValue("PT30S") Duration submitGrace) {
}
