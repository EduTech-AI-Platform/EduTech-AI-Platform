package org.example.gradingservice.config;

import lombok.RequiredArgsConstructor;
import org.example.gradingservice.service.impl.ReviewOutboxDelivery;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

@Configuration
@EnableScheduling
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.review.outbox.delivery-enabled", havingValue = "true")
public class ReviewOutboxSchedule {
    private final ReviewOutboxDelivery delivery;
    @Scheduled(fixedDelayString = "${app.review.outbox.delay-ms:5000}")
    public void deliver() { delivery.deliverNext(); }
}
