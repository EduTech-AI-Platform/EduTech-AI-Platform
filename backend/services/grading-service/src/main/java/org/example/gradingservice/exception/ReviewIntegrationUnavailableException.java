package org.example.gradingservice.exception;

public class ReviewIntegrationUnavailableException extends RuntimeException {
    public ReviewIntegrationUnavailableException(String message) {
        super(message);
    }
}
