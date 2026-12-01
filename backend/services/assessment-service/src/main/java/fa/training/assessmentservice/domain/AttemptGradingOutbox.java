package fa.training.assessmentservice.domain;

import fa.training.assessmentservice.enums.GradingDispatchStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Getter
@Setter
@NoArgsConstructor
@Table(name = "attempt_grading_outbox")
public class AttemptGradingOutbox {
    @Id
    @Column(name = "attempt_id")
    private UUID attemptId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private GradingDispatchStatus status;

    @Column(nullable = false)
    private int attempts;

    @Column(name = "next_attempt_at", nullable = false)
    private Instant nextAttemptAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "sent_at")
    private Instant sentAt;

    @Column(name = "last_error", length = 500)
    private String lastError;

    @Version
    private Long version;

    public static AttemptGradingOutbox pending(UUID attemptId, Instant now) {
        AttemptGradingOutbox row = new AttemptGradingOutbox();
        row.attemptId = attemptId;
        row.status = GradingDispatchStatus.PENDING;
        row.nextAttemptAt = now;
        row.createdAt = now;
        return row;
    }
}
