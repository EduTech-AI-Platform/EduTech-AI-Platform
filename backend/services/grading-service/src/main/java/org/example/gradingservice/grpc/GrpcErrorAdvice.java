package org.example.gradingservice.grpc;

import io.grpc.Status;
import org.example.gradingservice.exception.BusinessValidationException;
import org.example.gradingservice.exception.GradeConflictException;
import org.example.gradingservice.exception.ResourceNotFoundException;
import org.springframework.grpc.server.advice.GrpcAdvice;
import org.springframework.grpc.server.advice.GrpcExceptionHandler;

import java.util.stream.Collectors;

@GrpcAdvice
public class GrpcErrorAdvice {

    @GrpcExceptionHandler(ResourceNotFoundException.class)
    public Status notFound(ResourceNotFoundException ex) {
        return Status.NOT_FOUND.withDescription(ex.getMessage());
    }

    @GrpcExceptionHandler(BusinessValidationException.class)
    public Status invalid(BusinessValidationException ex) {
        String description = ex.getErrors().entrySet().stream()
                .map(entry -> entry.getKey() + ": " + String.join("; ", entry.getValue()))
                .collect(Collectors.joining(" | "));
        return Status.INVALID_ARGUMENT.withDescription(description);
    }

    @GrpcExceptionHandler(GradeConflictException.class)
    public Status conflict(GradeConflictException ex) {
        return Status.FAILED_PRECONDITION.withDescription(ex.getMessage());
    }
}
