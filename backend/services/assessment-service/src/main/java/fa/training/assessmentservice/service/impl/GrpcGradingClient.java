package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.config.GradingClientProperties;
import fa.training.assessmentservice.exception.AssessmentConflictException;
import fa.training.assessmentservice.exception.BadRequestException;
import fa.training.assessmentservice.exception.GradingClientException;
import fa.training.assessmentservice.exception.ResourceNotFoundException;
import fa.training.assessmentservice.service.GradingClient;
import fa.training.exam.contract.grading.v1.GetAttemptGradeRequest;
import fa.training.exam.contract.grading.v1.GradeAttemptRequest;
import fa.training.exam.contract.grading.v1.GradeAttemptResponse;
import fa.training.exam.contract.grading.v1.GradingInternalServiceGrpc;
import fa.training.exam.contract.grading.v1.ListAssessmentGradesRequest;
import fa.training.exam.contract.grading.v1.ListAssessmentGradesResponse;
import fa.training.exam.contract.grading.v1.SaveManualGradeRequest;
import io.grpc.Channel;
import io.grpc.Metadata;
import io.grpc.Status;
import io.grpc.StatusRuntimeException;
import io.grpc.stub.MetadataUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.grpc.client.GrpcChannelFactory;
import org.springframework.stereotype.Component;

import java.util.Optional;
import java.util.Set;
import java.util.concurrent.TimeUnit;

@Component
public class GrpcGradingClient implements GradingClient {
    private static final Metadata.Key<String> TOKEN = Metadata.Key.of("x-internal-token", Metadata.ASCII_STRING_MARSHALLER);
    private static final Set<Status.Code> PERMANENT = Set.of(Status.Code.INVALID_ARGUMENT, Status.Code.FAILED_PRECONDITION);

    private final GradingInternalServiceGrpc.GradingInternalServiceBlockingStub stub;
    private final long deadlineMillis;

    @Autowired
    public GrpcGradingClient(GrpcChannelFactory channels, GradingClientProperties properties) {
        this(channels.createChannel(properties.address()), properties);
    }

    GrpcGradingClient(Channel channel, GradingClientProperties properties) {
        GradingInternalServiceGrpc.GradingInternalServiceBlockingStub base = GradingInternalServiceGrpc.newBlockingStub(channel);
        if (properties.token() != null && !properties.token().isBlank()) {
            Metadata headers = new Metadata();
            headers.put(TOKEN, properties.token());
            base = base.withInterceptors(MetadataUtils.newAttachHeadersInterceptor(headers));
        }
        this.stub = base;
        this.deadlineMillis = properties.deadline().toMillis();
    }

    @Override
    public GradeAttemptResponse gradeAttempt(GradeAttemptRequest request) {
        try {
            return stub.withDeadlineAfter(deadlineMillis, TimeUnit.MILLISECONDS).gradeAttempt(request);
        } catch (StatusRuntimeException ex) {
            throw failure(ex);
        }
    }

    @Override
    public ListAssessmentGradesResponse listAssessmentGrades(ListAssessmentGradesRequest request) {
        try {
            return stub.withDeadlineAfter(deadlineMillis, TimeUnit.MILLISECONDS).listAssessmentGrades(request);
        } catch (StatusRuntimeException ex) {
            throw failure(ex);
        }
    }

    @Override
    public Optional<GradeAttemptResponse> getAttemptGrade(GetAttemptGradeRequest request) {
        try {
            return Optional.of(stub.withDeadlineAfter(deadlineMillis, TimeUnit.MILLISECONDS).getAttemptGrade(request));
        } catch (StatusRuntimeException ex) {
            if (ex.getStatus().getCode() == Status.Code.NOT_FOUND) {
                return Optional.empty();
            }
            throw failure(ex);
        }
    }

    @Override
    public GradeAttemptResponse saveManualGrade(SaveManualGradeRequest request) {
        try {
            return stub.withDeadlineAfter(deadlineMillis, TimeUnit.MILLISECONDS).saveManualGrade(request);
        } catch (StatusRuntimeException ex) {
            String description = ex.getStatus().getDescription() == null ? "" : ex.getStatus().getDescription();
            switch (ex.getStatus().getCode()) {
                case NOT_FOUND ->
                        throw new ResourceNotFoundException("The attempt or question was not found in the grading service");
                case FAILED_PRECONDITION -> throw new AssessmentConflictException(description);
                case INVALID_ARGUMENT -> throw new BadRequestException(description);
                default -> throw failure(ex);
            }
        }
    }

    private static GradingClientException failure(StatusRuntimeException ex) {
        Status.Code code = ex.getStatus().getCode();
        String description = ex.getStatus().getDescription();
        return new GradingClientException(!PERMANENT.contains(code),
                "grading-service answered " + code + (description == null ? "" : ": " + description), ex);
    }
}
