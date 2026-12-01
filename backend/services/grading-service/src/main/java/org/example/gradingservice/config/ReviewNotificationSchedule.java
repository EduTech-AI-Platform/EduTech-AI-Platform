package org.example.gradingservice.config;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.service.impl.ReviewNotificationDelivery;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
@Configuration @EnableScheduling @RequiredArgsConstructor
@ConditionalOnProperty(name="app.review.notifications.enabled",havingValue="true")
public class ReviewNotificationSchedule {
    private final ReviewNotificationDelivery delivery;
    @Scheduled(fixedDelayString="${app.review.notifications.delay-ms:5000}")
    public void deliver() { delivery.deliverNext(); }
}
