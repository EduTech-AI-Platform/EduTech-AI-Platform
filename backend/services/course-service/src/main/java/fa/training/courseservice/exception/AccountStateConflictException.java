package fa.training.courseservice.exception;

/** A stale or invalid account lifecycle transition. */
public class AccountStateConflictException extends RuntimeException {
    public AccountStateConflictException(String message) { super(message); }
}
