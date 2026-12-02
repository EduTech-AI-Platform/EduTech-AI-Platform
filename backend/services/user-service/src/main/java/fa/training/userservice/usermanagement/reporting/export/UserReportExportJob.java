package fa.training.userservice.usermanagement.reporting.export;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity @Table(name = "user_report_exports", uniqueConstraints = @UniqueConstraint(columnNames = {"actor_id", "request_key"}),
        indexes = @Index(columnList = "state,createdAt")) @Getter @Setter @NoArgsConstructor
public class UserReportExportJob {
    public enum State { QUEUED, PROCESSING, READY, FAILED, EXPIRED }
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "actor_id", nullable = false) private Long actorId;
    @Column(name = "request_key", nullable = false, length = 80) private String requestKey;
    @Column(nullable = false, columnDefinition = "TEXT") private String requestJson;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20) private State state = State.QUEUED;
    @Column(nullable = false) private Instant createdAt = Instant.now();
    private Instant generatedAt;
    private Instant expiresAt;
    private Instant leaseUntil;
    @Column(nullable = false) private Instant nextAttemptAt = Instant.now();
    private String leaseToken;
    private int attempts;
    private long rowCount;
    private String fileKey;
    @Column(columnDefinition = "TEXT") private String scopeFingerprint;
    @Column(columnDefinition = "TEXT") private String rowIdsJson;
    @Column(length = 500) private String error;
}
