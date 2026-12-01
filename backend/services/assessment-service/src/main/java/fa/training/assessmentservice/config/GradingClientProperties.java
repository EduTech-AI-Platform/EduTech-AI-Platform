package fa.training.assessmentservice.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.time.Duration;

@ConfigurationProperties(prefix = "app.grading")
public record GradingClientProperties(
        @DefaultValue("localhost:5102") String address,
        String token,
        @DefaultValue("3s") Duration deadline,
        @DefaultValue("50") int batchSize,
        @DefaultValue("30s") Duration retryBase,
        @DefaultValue("30m") Duration retryMax
) {
}
