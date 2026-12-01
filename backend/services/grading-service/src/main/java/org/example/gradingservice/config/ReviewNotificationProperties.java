package org.example.gradingservice.config;
import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;
@Getter @Setter @Component @ConfigurationProperties(prefix="app.review.notifications")
public class ReviewNotificationProperties {
    private String exchange = "notification.exchange";
    private String routingKey = "email.requested";
    private String frontendBaseUrl;
}
