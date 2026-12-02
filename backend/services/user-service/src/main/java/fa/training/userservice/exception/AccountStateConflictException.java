package fa.training.userservice.exception;

/** A stale or invalid account lifecycle transition. */
public class AccountStateConflictException extends RuntimeException {
    public AccountStateConflictException(String message) { super(message); }
}
