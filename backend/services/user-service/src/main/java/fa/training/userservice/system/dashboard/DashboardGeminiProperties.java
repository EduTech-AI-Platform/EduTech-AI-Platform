package fa.training.userservice.system.dashboard;

import lombok.Getter;
import lombok.Setter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/** Dashboard-only model selection plus shared Gemini endpoint credentials. */
@Configuration
@ConfigurationProperties(prefix = "app.dashboard.insights.gemini")
@Getter
@Setter
public class DashboardGeminiProperties {

    private String model = "gemini-3.5-flash-lite";

    @Value("${app.ai.gemini.api-key:}")
    private String apiKey;

    @Value("${app.ai.gemini.base-url:https://generativelanguage.googleapis.com/v1beta}")
    private String baseUrl;

    @Value("${app.ai.gemini.timeout-seconds:60}")
    private int timeoutSeconds;
}
