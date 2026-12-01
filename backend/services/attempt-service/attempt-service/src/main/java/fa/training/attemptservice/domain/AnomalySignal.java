package fa.training.attemptservice.domain;

import com.fasterxml.jackson.databind.JsonNode;
import fa.training.attemptservice.base.crud.domain.BaseEntity;
import fa.training.attemptservice.enums.AnomalyReviewStatus;
import fa.training.attemptservice.enums.AnomalyType;
import fa.training.attemptservice.enums.AnomalyReviewResult;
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
import java.util.UUID;

@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@Entity
@Table(
        name = "anomaly_signals",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_signal_monitoring_rule_detection",
                columnNames = {"monitoring_id", "rule_id", "detection_key"}
        ),
        indexes = {
                @Index(name = "idx_signal_source_event", columnList = "source_event_id"),
                @Index(name = "idx_signal_review_due", columnList = "review_status, review_due_at")
        }
)
public class AnomalySignal extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "monitoring_id", nullable = false, updatable = false)
    private AttemptMonitoring monitoring;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "rule_id", nullable = false, updatable = false)
    private MonitoringRule rule;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "source_event_id", updatable = false)
    private ExamActivityEvent sourceEvent;

    @Column(name = "question_id", updatable = false)
    private Long questionId;

    @Enumerated(EnumType.STRING)
    @Column(name = "anomaly_type", nullable = false, length = 30, updatable = false)
    private AnomalyType anomalyType;

    @Column(name = "detection_key", nullable = false, length = 200, updatable = false)
    private String detectionKey;

    @Column(name = "occurred_at", updatable = false)
    private OffsetDateTime occurredAt;

    @Column(name = "detected_at", nullable = false, updatable = false)
    private OffsetDateTime detectedAt;

    @Column(name = "detection_reason", nullable = false, columnDefinition = "TEXT", updatable = false)
    private String detectionReason;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "applied_rule_snapshot", nullable = false, columnDefinition = "jsonb", updatable = false)
    private JsonNode appliedRuleSnapshot;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "data_limitations", columnDefinition = "jsonb", updatable = false)
    private JsonNode dataLimitations;

    @Enumerated(EnumType.STRING)
    @Column(name = "review_status", length = 30)
    private AnomalyReviewStatus reviewStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "current_review_result", length = 30)
    private AnomalyReviewResult currentReviewResult;

    @Column(name = "current_review_reason", columnDefinition = "TEXT")
    private String currentReviewReason;

    @Column(name = "reviewer_id")
    private UUID reviewerId;

    @Column(name = "review_started_at")
    private OffsetDateTime reviewStartedAt;

    @Column(name = "reviewed_at")
    private OffsetDateTime reviewedAt;

    @Column(name = "review_due_at")
    private OffsetDateTime reviewDueAt;
}
