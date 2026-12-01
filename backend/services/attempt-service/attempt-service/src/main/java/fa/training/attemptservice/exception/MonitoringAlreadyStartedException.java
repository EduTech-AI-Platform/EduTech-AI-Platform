package fa.training.attemptservice.exception;

public class MonitoringAlreadyStartedException extends RuntimeException {
    public MonitoringAlreadyStartedException(String message) {
        super(message);
    }
}
