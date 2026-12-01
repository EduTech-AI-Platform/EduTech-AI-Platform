package org.example.gradingservice.service.impl;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.config.ReviewCorrelationFilter;
import org.example.gradingservice.domain.ReviewAuditEntry;
import org.example.gradingservice.domain.ReviewOutboxEvent;
import org.example.gradingservice.repository.ReviewAuditRepository;
import org.example.gradingservice.repository.ReviewOutboxRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

@Service
@RequiredArgsConstructor
public class ReviewChangeRecorder {
    private final ReviewAuditRepository audit;
    private final ReviewOutboxRepository outbox;
    private final JsonMapper json;

    // No independent commit: failure rolls back the business write as well.
    @Transactional(propagation = Propagation.MANDATORY)
    public void record(Long tenant, UUID aggregate, UUID actor, String action,
            Object before, Object after, Map<String, Object> eventPayload) {
        recordChange(tenant, aggregate, actor, action, "ONCE", before, after, eventPayload);
    }

    // Repeated management actions keep a stable event type; each revision is a distinct change.
    @Transactional(propagation = Propagation.MANDATORY)
    public void recordChange(Long tenant, UUID aggregate, UUID actor, String action, String changeKey,
            Object before, Object after, Map<String, Object> eventPayload) {
        Instant now = Instant.now();
        String correlation = ReviewCorrelationFilter.current();
        UUID eventId = UUID.randomUUID();
        ReviewAuditEntry entry = new ReviewAuditEntry(eventId, tenant, aggregate, actor, action, now, correlation,
                json.writeValueAsString(before), json.writeValueAsString(after));
        entry.setChangeKey(changeKey);
        audit.save(entry);
        ReviewOutboxEvent event = new ReviewOutboxEvent(eventId, tenant, aggregate, action, now, correlation,
                json.writeValueAsString(eventPayload));
        event.setChangeKey(changeKey);
        outbox.save(event);
    }
}
