package org.example.gradingservice.service.impl;

import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.domain.ReviewOutboxEvent;
import org.example.gradingservice.repository.ReviewOutboxRepository;
import org.example.gradingservice.service.ReviewEventSink;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ReviewOutboxDelivery {
    private final ReviewOutboxRepository events;
    private final ObjectProvider<ReviewEventSink> sinks;

    /** One event per transaction. A crash after remote ACK can resend the same eventId. */
    @Transactional
    public boolean deliverNext() {
        ReviewEventSink sink = sinks.getIfAvailable();
        if (sink == null) return false; // No transport configured: retain durable pending events.
        Instant now = Instant.now();
        for (ReviewOutboxEvent event : events.lockPending(now, PageRequest.of(0, 1))) {
            if (event.getPublishedAt() != null || event.getNextAttemptAt().isAfter(now)) continue;
            try {
                sink.publish(event.getId(), event.getTenantId(), event.getAggregateId(), event.getEventType(),
                        event.getOccurredAt(), event.getCorrelationId(), event.getPayload());
                event.delivered();
            } catch (RuntimeException unavailable) {
                event.failed(); // No credentials or remote error text stored in audit/outbox.
            }
            return true;
        }
        return false;
    }
}
