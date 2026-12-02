package fa.training.userservice.system.auth.session;

import fa.training.userservice.usermanagement.rbac.user.User;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import org.hibernate.annotations.ColumnDefault;

@Entity @Table(name = "login_sessions")
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class LoginSession {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;
    @Column(nullable = false) private Instant createdAt;
    @Column(nullable = false) private Instant expiresAt;
    @Builder.Default
    @Column(nullable = false)
    @ColumnDefault("false")
    private boolean rememberMe = false;
    private String deviceInfo;
    private String ipAddress;
    private Instant revokedAt;
    private Long revokedBy;
    @Column(length = 500) private String revokeReason;
}
