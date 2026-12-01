package fa.training.assessmentservice.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.time.Duration;

@ConfigurationProperties(prefix = "app.guest")
public record GuestProperties(
        @DefaultValue("/internal/guest-tokens") String tokenPath,
        String internalToken,
        @DefaultValue("PT2M") Duration tokenMargin,
        @DefaultValue("PT12H") Duration openLinkSession
) {
}
