package org.example.gradingservice.service.impl;

import org.example.gradingservice.config.AssessmentRubricProperties;
import org.example.gradingservice.dto.AssessmentRubricVersion;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.example.gradingservice.helper.AssessmentRubricValidator;
import org.example.gradingservice.service.AssessmentRubricProvider;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.UUID;

@Component
public class AssessmentRubricHttpClient implements AssessmentRubricProvider {
    private final RestClient client;
    private final AssessmentRubricValidator validator;
    private final boolean configuredBearer;
    public AssessmentRubricHttpClient(AssessmentRubricProperties properties, AssessmentRubricValidator validator) {
        this.validator = validator;
        this.configuredBearer = StringUtils.hasText(properties.getBearerToken());
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(3)).followRedirects(HttpClient.Redirect.NEVER).build());
        factory.setReadTimeout(Duration.ofSeconds(5));
        RestClient.Builder builder = RestClient.builder().baseUrl(properties.getBaseUrl()).requestFactory(factory);
        if (StringUtils.hasText(properties.getBearerToken())) {
            builder.defaultHeaders(headers -> headers.setBearerAuth(properties.getBearerToken()));
        }
        this.client = builder.build();
    }
    @Override
    public AssessmentRubricVersion getVersion(Long tenantId, UUID rubricId, Integer versionNumber) {
        if (tenantId == null || rubricId == null || versionNumber == null || versionNumber < 1) {
            throw new ReviewIntegrationUnavailableException("Select a rubric ID and positive version number for this tenant");
        }
        AssessmentRubricVersion version;
        try {
            version = client.get().uri("/api/v1/rubric/{id}/versions/{number}", rubricId, versionNumber)
                    .headers(headers -> {
                        if (!configuredBearer && org.springframework.web.context.request.RequestContextHolder.getRequestAttributes()
                                instanceof org.springframework.web.context.request.ServletRequestAttributes attributes) {
                            String bearer = attributes.getRequest().getHeader("Authorization");
                            if (bearer != null && bearer.startsWith("Bearer ")) headers.set("Authorization", bearer);
                        }
                    }).retrieve().body(AssessmentRubricVersion.class);
        } catch (RestClientException exception) {
            // Không trả token, URL chứa dữ liệu hoặc response nội bộ của service kia cho client.
            throw new ReviewIntegrationUnavailableException("Cannot read the selected rubric version from assessment-service");
        }
        validator.validate(version, tenantId, rubricId, versionNumber);
        return version;
    }
}
