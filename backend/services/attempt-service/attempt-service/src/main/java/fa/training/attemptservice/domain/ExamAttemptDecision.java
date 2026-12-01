package fa.training.attemptservice.domain;

import com.fasterxml.jackson.databind.JsonNode;
import fa.training.attemptservice.base.crud.domain.BaseEntity;
import fa.training.attemptservice.enums.ExamDecisionType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.OffsetDateTime;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.UUID;

@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@Entity
@Table(name = "exam_attempt_decisions", indexes = {
        @jakarta.persistence.Index(name = "idx_decision_attempt", columnList = "attempt_id"),
        @jakarta.persistence.Index(name = "idx_decision_actor", columnList = "decided_by")
})
public class ExamAttemptDecision extends BaseEntity {
    @Column(name = "attempt_id", nullable = false, updatable = false)
    private Long attemptId;

    @Enumerated(EnumType.STRING)
    @Column(name = "decision_type", nullable = false, length = 30, updatable = false)
    private ExamDecisionType decisionType;

    @Column(name = "reason", nullable = false, columnDefinition = "TEXT", updatable = false)
    private String reason;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "decision_details", columnDefinition = "jsonb", updatable = false)
    private JsonNode decisionDetails;

    @Column(name = "decided_by", nullable = false, updatable = false)
    private UUID decidedBy;

    @Column(name = "decided_at", nullable = false, updatable = false)
    private OffsetDateTime decidedAt;

    @ManyToMany
    @JoinTable(
            name = "decision_anomaly_signals",
            joinColumns = @JoinColumn(name = "decision_id"),
            inverseJoinColumns = @JoinColumn(name = "signal_id"),
            uniqueConstraints = @UniqueConstraint(columnNames = {"decision_id", "signal_id"})
    )
    @lombok.Builder.Default
    private Set<AnomalySignal> signals = new LinkedHashSet<>();
}
