package fa.training.notificationservice.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.time.Duration;
import java.util.List;

@ConfigurationProperties(prefix = "app.notification.email")
public record NotificationEmailProperties(
        @DefaultValue("notification.exchange") String exchange,
        @DefaultValue("email.requested") String routingKey,
        @DefaultValue("notification.email.requested") String queue,
        @DefaultValue("notification.email.dead") String deadLetterQueue,
        @DefaultValue({"PT1M", "PT5M", "PT30M"}) List<Duration> retryDelays,
        @DefaultValue("PT2M") Duration sendingTimeout
) {
    public NotificationEmailProperties {
        if (retryDelays == null || retryDelays.isEmpty()) {
            throw new IllegalArgumentException("app.notification.email.retry-delays needs at least one delay");
        }
    }

    public String deadLetterExchange() {
        return exchange + ".dlx";
    }

    public String retryQueue(int tier) {
        return queue + ".retry." + tier;
    }
}
