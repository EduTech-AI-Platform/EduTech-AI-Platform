package fa.training.userservice.system.auth.session;

import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.List;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LoginSessionRepository extends JpaRepository<LoginSession, Long> {
    List<LoginSession> findByUserIdAndRevokedAtIsNullAndExpiresAtAfterOrderByCreatedAtDesc(Long userId, Instant now);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<LoginSession>
    findByUserIdAndRevokedAtIsNullAndExpiresAtAfterOrderByIdAsc(
            Long userId,
            Instant now);
}
