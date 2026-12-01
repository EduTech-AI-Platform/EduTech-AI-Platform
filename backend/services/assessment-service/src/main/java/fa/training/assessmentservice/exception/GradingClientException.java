package fa.training.assessmentservice.exception;

public class GradingClientException extends RuntimeException {
    private final boolean retryable;

    public GradingClientException(boolean retryable, String message, Throwable cause) {
        super(message, cause);
        this.retryable = retryable;
    }

    public boolean isRetryable() {
        return retryable;
    }
}
