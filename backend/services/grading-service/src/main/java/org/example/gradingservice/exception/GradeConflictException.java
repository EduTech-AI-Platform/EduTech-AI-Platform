package org.example.gradingservice.exception;

public class GradeConflictException extends RuntimeException {

    public GradeConflictException(String message) {
        super(message);
    }
}
