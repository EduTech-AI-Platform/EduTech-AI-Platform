package fa.training.assessmentservice.grpc;

import fa.training.assessmentservice.exception.ResourceNotFoundException;
import io.grpc.Status;
import org.springframework.grpc.server.advice.GrpcAdvice;
import org.springframework.grpc.server.advice.GrpcExceptionHandler;

@GrpcAdvice
public class GrpcErrorAdvice {
    @GrpcExceptionHandler(ResourceNotFoundException.class)
    public Status notFound(ResourceNotFoundException ex) {
        return Status.NOT_FOUND.withDescription(ex.getMessage());
    }
}
