package fa.training.courseservice.security;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.time.Duration;

@ConfigurationProperties(prefix = "app.security.user-service")
public record UserServiceProperties(
        @DefaultValue("http://localhost:5020") String baseUrl,
        @DefaultValue("/api/me/access") String accessPath,
        @DefaultValue("permissionCodes") String permissionField,
        @DefaultValue("60s") Duration cacheTtl,
        @DefaultValue("10m") Duration staleTtl,
        @DefaultValue("2s") Duration connectTimeout,
        @DefaultValue("3s") Duration readTimeout
) {}
