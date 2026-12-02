package fa.training.courseservice.security;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties(prefix = "app.security.claims")
public record ActorClaimsProperties(
        @DefaultValue("uid") String userId,
        @DefaultValue("tenantId") String tenantId,
        @DefaultValue("roles") String roles,
        @DefaultValue("email") String email,
        @DefaultValue("firstName") String firstName,
        @DefaultValue("lastName") String lastName
) {}
