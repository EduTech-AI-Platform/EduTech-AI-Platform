package fa.training.userservice.system.auth.session;

import fa.training.userservice.base.redis.RedisService;
import fa.training.userservice.exception.ResourceNotFoundException;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import fa.training.userservice.usermanagement.account.UserAccountStateRules;
import jakarta.persistence.LockModeType;

@Service
@Transactional
public class LoginSessionService {

    private final LoginSessionRepository repository;
    private final UserRepository users;
    private final EntityManager entityManager;
    private final RedisService redisService;

    public LoginSessionService(LoginSessionRepository repository,
                               UserRepository users,
                               EntityManager entityManager,
                               @Autowired(required = false) RedisService redisService) {
        this.repository = repository;
        this.users = users;
        this.entityManager = entityManager;
        this.redisService = redisService;
    }

    public User lockUser(Long userId) {
        User user = users.lockForSessionChange(userId).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        entityManager.refresh(user, LockModeType.PESSIMISTIC_WRITE);
        return user;
    }

    public LoginSession create(User user, Instant expiresAt, String device, String ip) {
        return create(user, expiresAt, device, ip, true);
    }

    public LoginSession create(User user, Instant expiresAt, String device, String ip, boolean rememberMe) {
        user = lockUser(user.getId());
        assertAccountAvailable(user);
        LoginSession session = repository.save(LoginSession.builder().user(user).createdAt(Instant.now())
                .expiresAt(expiresAt).rememberMe(rememberMe).deviceInfo(device).ipAddress(ip).build());

        if (redisService != null) {
            redisService.delete("session:revoked:" + session.getId());
            cacheActiveSession(session.getId(), user.getEmail(), expiresAt);
        }
        return session;
    }

    @Transactional(readOnly = true)
    public List<LoginSession> listActive(Long userId) {
        return repository.findByUserIdAndRevokedAtIsNullAndExpiresAtAfterOrderByCreatedAtDesc(userId, Instant.now());
    }

    @Transactional(readOnly = true)
    public void assertActive(Long id, String email) {
        if (id == null) throw new BadCredentialsException("Session is no longer valid. Please sign in again.");

        if (redisService != null) {
            if (redisService.hasKey("session:revoked:" + id)) {
                throw new BadCredentialsException("Session has expired or was revoked. Please sign in again.");
            }
            String cachedEmail = redisService.get("session:active:" + id);
            if (cachedEmail != null && Objects.equals(cachedEmail, email)) {
                return;
            }
        }

        LoginSession session = repository.findById(id)
                .orElseThrow(() -> new BadCredentialsException("Session is no longer valid"));
        if (!Objects.equals(session.getUser().getEmail(), email)) throw new BadCredentialsException("Invalid session owner");
        assertActive(session);

        if (redisService != null) {
            cacheActiveSession(id, email, session.getExpiresAt());
        }
    }

    private void cacheActiveSession(Long id, String email, Instant expiresAt) {
        Duration remaining = Duration.between(Instant.now(), expiresAt);
        if (remaining.isNegative() || remaining.isZero()) return;
        Duration limit = Duration.ofHours(1);
        redisService.set("session:active:" + id, email, remaining.compareTo(limit) > 0 ? limit : remaining);
    }

    public void assertActive(LoginSession session) {
        if (session == null || session.getRevokedAt() != null || !session.getExpiresAt().isAfter(Instant.now()))
            throw new BadCredentialsException("Session has expired or was revoked. Please sign in again.");
        assertAccountAvailable(session.getUser());
    }

    private void assertAccountAvailable(User user) {
        if (!UserAccountStateRules.isLoginEligible(user)
                || UserAccountStateRules.isLocked(user))
            throw new BadCredentialsException("Account is not available. Please contact an administrator.");
    }

    public LoginSession prepareRotation(LoginSession session) {
        if (session == null) throw new BadCredentialsException("Please sign in again");
        lockUser(session.getUser().getId());
        entityManager.refresh(session, LockModeType.PESSIMISTIC_WRITE);
        assertActive(session);
        return session;
    }

    public void revoke(Long userId, Long sessionId, Long actorId, String reason) {
        lockUser(userId);
        LoginSession session = repository.findById(sessionId)
                .filter(s -> Objects.equals(s.getUser().getId(), userId))
                .orElseThrow(() -> new ResourceNotFoundException("Session not found for this user"));
        entityManager.refresh(session, LockModeType.PESSIMISTIC_WRITE);
        markRevoked(session, actorId, reason);
    }

    public void revokeAll(Long userId, Long exceptSessionId, Long actorId, String reason) {
        lockUser(userId);
        for (LoginSession session : repository.findByUserIdAndRevokedAtIsNullAndExpiresAtAfterOrderByIdAsc(userId, Instant.now())) {
            if (!Objects.equals(session.getId(), exceptSessionId)) markRevoked(session, actorId, reason);
        }
    }

    private void markRevoked(LoginSession session, Long actor, String reason) {
        if (session.getRevokedAt() != null) return;
        session.setRevokedAt(Instant.now());
        session.setRevokedBy(actor);
        session.setRevokeReason(reason);
        repository.saveAndFlush(session);

        if (redisService != null) {
            redisService.delete("session:active:" + session.getId());
            redisService.set("session:revoked:" + session.getId(), "REVOKED", Duration.ofDays(1));
        }
    }
}
