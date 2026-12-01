package fa.training.attemptservice.exception;

public class AttemptServiceUnavailableException extends RuntimeException {
    public AttemptServiceUnavailableException(String message) {
        super(message);
    }

    public AttemptServiceUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
