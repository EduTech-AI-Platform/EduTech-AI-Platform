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
@Table(name = "review_audit_entries", uniqueConstraints = @UniqueConstraint(
        name = "uk_review_audit_change", columnNames = {"tenant_id", "aggregate_id", "action", "change_key"}))
public class ReviewAuditEntry {
    @Id private UUID id;
    @Setter
    @Column(nullable = false, updatable = false, length = 100, columnDefinition = "varchar(100) default 'ONCE'")
    private String changeKey = "ONCE";
    @Column(nullable = false, updatable = false) private Long tenantId;
    @Column(nullable = false, updatable = false) private UUID aggregateId;
    @Column(nullable = false, updatable = false) private UUID actorId;
    @Column(nullable = false, updatable = false, length = 60) private String action;
    @Column(nullable = false, updatable = false) private Instant occurredAt;
    @Column(nullable = false, updatable = false, length = 100) private String correlationId;
    @Column(nullable = false, updatable = false, columnDefinition = "text") private String beforeState;
    @Column(nullable = false, updatable = false, columnDefinition = "text") private String afterState;

    public ReviewAuditEntry(UUID id, Long tenantId, UUID aggregateId, UUID actorId, String action,
            Instant occurredAt, String correlationId, String beforeState, String afterState) {
        this.id = id; this.tenantId = tenantId; this.aggregateId = aggregateId; this.actorId = actorId;
        this.action = action; this.occurredAt = occurredAt; this.correlationId = correlationId;
        this.beforeState = beforeState; this.afterState = afterState;
    }
}
