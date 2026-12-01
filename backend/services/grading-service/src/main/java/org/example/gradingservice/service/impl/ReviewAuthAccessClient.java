package org.example.gradingservice.service.impl;

import org.example.gradingservice.config.ReviewAuthProperties;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.databind.JsonNode;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.HashSet;
import java.util.Set;

@Component
@ConditionalOnProperty(name="app.review.auth.enabled",havingValue="true")
public class ReviewAuthAccessClient {
    private final RestClient client;
    public ReviewAuthAccessClient(ReviewAuthProperties properties) {
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(2)).followRedirects(HttpClient.Redirect.NEVER).build());
        factory.setReadTimeout(Duration.ofSeconds(4));
        client = RestClient.builder().baseUrl(properties.getBaseUrl()).requestFactory(factory).build();
    }
    public Set<String> globalPermissions(String token) {
        try {
            JsonNode body = client.get().uri("/api/me/access").headers(headers -> headers.setBearerAuth(token)).retrieve().body(JsonNode.class);
            if (body != null && body.has("data")) body = body.path("data");
            if (body == null || !body.path("globalPermissionCodes").isArray()) throw new IllegalArgumentException();
            Set<String> codes = new HashSet<>();
            for (JsonNode code : body.path("globalPermissionCodes")) {
                if (!code.isString()) throw new IllegalArgumentException();
                codes.add(code.asText());
            }
            return Set.copyOf(codes);
        } catch (RestClientResponseException error) {
            if (error.getStatusCode().value() == 401 || error.getStatusCode().value() == 403)
                throw new OAuth2AuthenticationException("invalid_token");
            throw unavailable();
        } catch (OAuth2AuthenticationException error) { throw error;
        } catch (RuntimeException error) { throw unavailable(); }
    }
    private OAuth2AuthenticationException unavailable() {
        return new OAuth2AuthenticationException(new org.springframework.security.oauth2.core.OAuth2Error("temporarily_unavailable"), "Cannot verify current permissions with Auth service");
    }
}
