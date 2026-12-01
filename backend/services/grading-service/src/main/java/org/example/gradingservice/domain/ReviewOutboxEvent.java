package org.example.gradingservice.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;
import lombok.NoArgsConstructor;

@Entity
@Getter
@NoArgsConstructor
@Table(name = "review_outbox_events", uniqueConstraints = @UniqueConstraint(
        name = "uk_review_outbox_change", columnNames = {"tenant_id", "aggregate_id", "event_type", "change_key"}),
        indexes = @Index(name = "idx_review_outbox_pending", columnList = "published_at,next_attempt_at,occurred_at"))
public class ReviewOutboxEvent {
    @Id private UUID id;
    @Setter
    @Column(nullable = false, updatable = false, length = 100, columnDefinition = "varchar(100) default 'ONCE'")
    private String changeKey = "ONCE";
    @Column(nullable = false, updatable = false) private Long tenantId;
    @Column(nullable = false, updatable = false) private UUID aggregateId;
    @Column(nullable = false, updatable = false, length = 60) private String eventType;
    @Column(nullable = false, updatable = false) private Instant occurredAt;
    @Column(nullable = false, updatable = false, length = 100) private String correlationId;
    @Column(nullable = false, updatable = false, columnDefinition = "text") private String payload;
    @Column(nullable = false) private int attempts;
    @Column(nullable = false) private Instant nextAttemptAt;
    private Instant publishedAt;

    public ReviewOutboxEvent(UUID id, Long tenantId, UUID aggregateId, String eventType,
            Instant occurredAt, String correlationId, String payload) {
        this.id = id; this.tenantId = tenantId; this.aggregateId = aggregateId; this.eventType = eventType;
        this.occurredAt = occurredAt; this.correlationId = correlationId; this.payload = payload;
        this.nextAttemptAt = occurredAt;
    }
    public void delivered() { attempts++; publishedAt = Instant.now(); }
    public void failed() { attempts++; nextAttemptAt = Instant.now().plusSeconds(Math.min(3600L, 30L * attempts)); }
}
