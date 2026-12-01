package org.example.gradingservice.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@Getter
@Setter
@Component
@ConfigurationProperties(prefix = "app.review.assessment")
public class AssessmentRubricProperties {
    private String baseUrl = "http://localhost:5000";
    private String bearerToken;
    // Cấu hình chọn version cho seed dev; không chọn latest và không dùng chung xuyên tenant.
    private Map<String, Selection> selections = new LinkedHashMap<>();
    @Getter
    @Setter
    public static class Selection {
        private UUID rubricId;
        private Integer versionNumber;
    }
}
