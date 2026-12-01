package fa.training.attemptservice.domain;

import com.fasterxml.jackson.databind.JsonNode;
import fa.training.attemptservice.base.crud.domain.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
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
        name = "attempt_monitoring",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_attempt_monitoring_attempt",
                columnNames = "attempt_id"
        )
)
public class AttemptMonitoring extends BaseEntity {

    @Column(name = "attempt_id", nullable = false, updatable = false)
    private Long attemptId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "config_id", nullable = false, updatable = false)
    private MonitoringConfig config;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "applied_config_snapshot", nullable = false, columnDefinition = "jsonb")
    private JsonNode appliedConfigSnapshot;

    @Column(name = "notice_displayed_at", nullable = false, updatable = false)
    private OffsetDateTime noticeDisplayedAt;

    @Column(name = "started_at", nullable = false, updatable = false)
    private OffsetDateTime startedAt;

    @Column(name = "ended_at")
    private OffsetDateTime endedAt;

    @Column(name = "checks_completed_at")
    private OffsetDateTime checksCompletedAt;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "data_limitations", columnDefinition = "jsonb")
    private JsonNode dataLimitations;
}
