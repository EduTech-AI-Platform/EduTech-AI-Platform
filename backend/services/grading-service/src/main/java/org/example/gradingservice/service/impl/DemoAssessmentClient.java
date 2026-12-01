package org.example.gradingservice.service.impl;

import org.example.gradingservice.config.AssessmentRubricProperties;
import org.example.gradingservice.dto.DemoAssessmentPayload;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import java.net.http.HttpClient;
import java.time.Duration;

@Component @Profile("local-demo")
@ConditionalOnProperty(name="app.review.demo-submissions.enabled",havingValue="true")
public class DemoAssessmentClient {
    private final RestClient client;
    public DemoAssessmentClient(AssessmentRubricProperties properties) {
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(3)).followRedirects(HttpClient.Redirect.NEVER).build());
        factory.setReadTimeout(Duration.ofSeconds(5));
        client = RestClient.builder().baseUrl(properties.getBaseUrl()).requestFactory(factory).build();
    }
    public DemoAssessmentPayload load() {
        try {
            DemoAssessmentPayload payload = client.get().uri("/api/v1/dev/exm012/submissions")
                    .retrieve().body(DemoAssessmentPayload.class);
            if (payload == null) throw new IllegalArgumentException();
            return payload;
        } catch (RuntimeException error) {
            throw new ReviewIntegrationUnavailableException("Cannot read submitted demo attempts. Enable the demo submissions endpoint in assessment-service.");
        }
    }
}
