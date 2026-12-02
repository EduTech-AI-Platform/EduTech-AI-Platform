package fa.training.userservice.system.auth.bruteforce;

import java.time.LocalDateTime;

public record LoginAttemptResult(
        boolean blocked,
        int failedAttempts,
        int attemptsLeft,
        LocalDateTime lockoutUntil
) {}
