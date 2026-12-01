package fa.training.assessmentservice.security;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties(prefix = "app.security.claims")
public record ActorClaimsProperties(
        @DefaultValue("sub") String userId,
        @DefaultValue("tenantId") String tenantId,
        @DefaultValue("roles") String roles,
        @DefaultValue("pid") String participantId,
        @DefaultValue("aid") String assessmentId,
        @DefaultValue("gen") String invitationGeneration
) {
}
