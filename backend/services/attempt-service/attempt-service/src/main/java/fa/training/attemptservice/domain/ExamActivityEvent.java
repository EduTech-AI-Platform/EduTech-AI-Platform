package fa.training.attemptservice.domain;

import com.fasterxml.jackson.databind.JsonNode;
import fa.training.attemptservice.base.crud.domain.BaseEntity;
import fa.training.attemptservice.enums.ActivityEventType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.OffsetDateTime;

@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@Entity
@Table(
        name = "exam_activity_events",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_activity_event_monitoring_key",
                columnNames = {"monitoring_id", "event_key"}
        ),
        indexes = @Index(name = "idx_activity_event_monitoring_time", columnList = "monitoring_id, occurred_at")
)
public class ExamActivityEvent extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "monitoring_id", nullable = false, updatable = false)
    private AttemptMonitoring monitoring;

    @Column(name = "event_key", nullable = false, length = 200, updatable = false)
    private String eventKey;

    @Enumerated(EnumType.STRING)
    @Column(name = "event_type", nullable = false, length = 50, updatable = false)
    private ActivityEventType eventType;

    @Column(name = "question_id", updatable = false)
    private Long questionId;

    @Column(name = "occurred_at", nullable = false, updatable = false)
    private OffsetDateTime occurredAt;

    @Column(name = "received_at", nullable = false, updatable = false)
    private OffsetDateTime receivedAt;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "payload", columnDefinition = "jsonb", updatable = false)
    private JsonNode payload;

    @Column(name = "data_reliable", nullable = false, updatable = false)
    private Boolean dataReliable;

    @Column(name = "data_limitation_reason", columnDefinition = "TEXT", updatable = false)
    private String dataLimitationReason;
}
