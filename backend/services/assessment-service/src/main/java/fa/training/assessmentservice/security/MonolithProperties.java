package fa.training.assessmentservice.security;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.time.Duration;

@ConfigurationProperties(prefix = "app.security.monolith")
public record MonolithProperties(
        @DefaultValue("http://localhost:8080") String baseUrl,
        @DefaultValue("/api/me/access") String accessPath,
        @DefaultValue("globalPermissionCodes") String permissionField,
        @DefaultValue("60s") Duration cacheTtl,
        @DefaultValue("10m") Duration staleTtl,
        @DefaultValue("1s") Duration connectTimeout,
        @DefaultValue("2s") Duration readTimeout
) {
}
