package fa.training.assessmentservice.messaging;

public class InvitationMailException extends RuntimeException {
    private final boolean retryable;

    public InvitationMailException(String message, boolean retryable, Throwable cause) {
        super(message, cause);
        this.retryable = retryable;
    }

    public boolean isRetryable() {
        return retryable;
    }
}
