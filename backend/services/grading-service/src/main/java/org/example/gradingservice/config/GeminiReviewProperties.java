package org.example.gradingservice.config;
import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;
@Getter @Setter @Component @ConfigurationProperties(prefix="app.review.gemini")
public class GeminiReviewProperties {
    private String baseUrl = "https://generativelanguage.googleapis.com";
    private String apiKey;
    private String model;
    private boolean enabled;
    public GeminiReviewProperties() { }
    @org.springframework.beans.factory.annotation.Autowired
    public GeminiReviewProperties(@org.springframework.beans.factory.annotation.Value("${GEMINI_API_KEY:}") String apiKey,
            @org.springframework.beans.factory.annotation.Value("${GEMINI_MODEL:}") String model) {
        this.apiKey = apiKey;
        this.model = model;
    }
}
