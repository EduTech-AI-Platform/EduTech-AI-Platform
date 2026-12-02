package fa.training.courseservice.exception;

import lombok.Getter;

import java.time.LocalDateTime;

@Getter
public class AccountLockedException extends RuntimeException {

    private final LocalDateTime lockoutUntil;
    private final long remainingMinutes;

    public AccountLockedException(String message, LocalDateTime lockoutUntil, long remainingMinutes) {
        super(message);
        this.lockoutUntil = lockoutUntil;
        this.remainingMinutes = remainingMinutes;
    }

    public AccountLockedException(String message) {
        super(message);
        this.lockoutUntil = null;
        this.remainingMinutes = 0;
    }
}
