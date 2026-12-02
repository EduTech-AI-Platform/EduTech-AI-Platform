package fa.training.userservice.system.auth.token.refresh;

import fa.training.userservice.usermanagement.rbac.user.User;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.time.LocalDateTime;
import fa.training.userservice.system.auth.session.LoginSession;

@Entity
@Table(
        name = "refresh_token",
        indexes = { @Index(name = "idx_refresh_token_hash", columnList = "tokenHash"),
                    @Index(name = "idx_refresh_token_expiry", columnList = "expiryDate")}
)
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class RefreshToken {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;

    @Column(nullable = false, unique = true, length = 512)
    String tokenHash;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "userId", nullable = false)
    User user;

    @Column(nullable = false)
    Instant expiryDate;

    boolean revoked;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id")
    LoginSession session;

    @Column(length = 255)
    String deviceInfo;

    @Column(length = 100)
    String ipAddress;

    @CreationTimestamp
    @Column(updatable = false, nullable = false)
    protected LocalDateTime createdAt;
}
