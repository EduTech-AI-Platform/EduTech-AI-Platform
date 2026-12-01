package org.example.gradingservice.service;

import java.time.Instant;
import java.util.UUID;

/** Trusted transport adapter. Receiver MUST durably deduplicate by eventId before acknowledging.
 * Implementations must use finite timeouts and must not change review database records.
 */
public interface ReviewEventSink {
    void publish(UUID eventId, Long tenantId, UUID aggregateId, String eventType,
            Instant occurredAt, String correlationId, String payload);
}
