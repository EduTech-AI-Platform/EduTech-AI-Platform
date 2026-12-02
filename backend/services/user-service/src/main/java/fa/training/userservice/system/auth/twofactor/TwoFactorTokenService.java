package fa.training.userservice.system.auth.twofactor;

import fa.training.userservice.exception.BadRequestException;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@Service
public class TwoFactorTokenService {

    private static class PendingAuth {
        final Long userId;
        final boolean rememberMe;
        final Instant expiresAt;
        final AtomicInteger failedAttempts = new AtomicInteger(0);

        PendingAuth(Long userId, Instant expiresAt, boolean rememberMe) {
            this.userId = userId;
            this.rememberMe = rememberMe;
            this.expiresAt = expiresAt;
        }
    }

    private record PendingSetup(String secret, Instant expiresAt) {}

    private final Map<String, PendingAuth> pendingAuthMap = new ConcurrentHashMap<>();
    private final Map<Long, PendingSetup> pendingSetupMap = new ConcurrentHashMap<>();

    private static final long LOGIN_TOKEN_TTL_SECONDS = 300; // 5 minutes
    private static final long SETUP_TTL_SECONDS = 600; // 10 minutes
    private static final int MAX_FAILED_ATTEMPTS = 5;

    public String createTwoFactorToken(Long userId) {
        return createTwoFactorToken(userId, false);
    }

    public String createTwoFactorToken(Long userId, boolean rememberMe) {
        cleanupExpired();
        String token = UUID.randomUUID().toString();
        pendingAuthMap.put(token, new PendingAuth(userId, Instant.now().plusSeconds(LOGIN_TOKEN_TTL_SECONDS), rememberMe));
        return token;
    }

    public Long validateToken(String token) {
        cleanupExpired();
        PendingAuth auth = pendingAuthMap.get(token);
        if (auth == null || auth.expiresAt.isBefore(Instant.now())) {
            pendingAuthMap.remove(token);
            throw new BadRequestException("Verification session expired or invalid. Please login again.");
        }
        if (auth.failedAttempts.get() >= MAX_FAILED_ATTEMPTS) {
            pendingAuthMap.remove(token);
            throw new BadRequestException("Too many failed attempts. Please login again.");
        }
        return auth.userId;
    }

    public boolean isRememberMe(String token) {
        validateToken(token);
        PendingAuth pending = pendingAuthMap.get(token);
        if (pending == null) throw new BadRequestException("Verification session expired or invalid. Please login again.");
        return pending.rememberMe;
    }

    public void recordFailedAttempt(String token) {
        PendingAuth auth = pendingAuthMap.get(token);
        if (auth != null) {
            int attempts = auth.failedAttempts.incrementAndGet();
            if (attempts >= MAX_FAILED_ATTEMPTS) {
                pendingAuthMap.remove(token);
            }
        }
    }

    public void consumeToken(String token) {
        pendingAuthMap.remove(token);
    }

    public Long validateAndConsumeToken(String token) {
        Long userId = validateToken(token);
        consumeToken(token);
        return userId;
    }

    public void storePendingSetup(Long userId, String secret) {
        cleanupExpired();
        pendingSetupMap.put(userId, new PendingSetup(secret, Instant.now().plusSeconds(SETUP_TTL_SECONDS)));
    }

    public String getPendingSetup(Long userId) {
        cleanupExpired();
        PendingSetup setup = pendingSetupMap.get(userId);
        if (setup == null || setup.expiresAt().isBefore(Instant.now())) {
            return null;
        }
        return setup.secret();
    }

    public void removePendingSetup(Long userId) {
        pendingSetupMap.remove(userId);
    }

    private void cleanupExpired() {
        Instant now = Instant.now();
        pendingAuthMap.entrySet().removeIf(entry -> entry.getValue().expiresAt.isBefore(now));
        pendingSetupMap.entrySet().removeIf(entry -> entry.getValue().expiresAt().isBefore(now));
    }
}
