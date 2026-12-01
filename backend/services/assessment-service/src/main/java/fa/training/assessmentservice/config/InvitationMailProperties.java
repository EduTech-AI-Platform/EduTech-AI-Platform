package fa.training.assessmentservice.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.time.Duration;

@ConfigurationProperties(prefix = "app.invitations.mail")
public record InvitationMailProperties(
        @DefaultValue("true") boolean enabled,
        @DefaultValue("50") int batchSize,
        @DefaultValue("PT2M") Duration lease,
        @DefaultValue("5") int maxAttempts,
        @DefaultValue("PT30S") Duration retryBase,
        @DefaultValue("PT30M") Duration retryMax,
        @DefaultValue("notification.exchange") String exchange,
        @DefaultValue("email.requested") String routingKey,
        @DefaultValue("exam-invitation") String templateKey,
        @DefaultValue("2") int templateVersion,
        @DefaultValue("PT5S") Duration confirmTimeout,
        @DefaultValue("UTC") String defaultTimeZone
) {
}
