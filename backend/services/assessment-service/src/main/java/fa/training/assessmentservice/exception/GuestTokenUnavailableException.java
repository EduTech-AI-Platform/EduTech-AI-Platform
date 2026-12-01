package fa.training.assessmentservice.exception;

public class GuestTokenUnavailableException extends RuntimeException {

    public GuestTokenUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
