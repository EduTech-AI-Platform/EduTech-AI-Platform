package fa.training.assessmentservice.grpc;

import com.google.protobuf.Timestamp;
import fa.training.assessmentservice.dto.AttemptInfoDTO;
import fa.training.assessmentservice.enums.AttemptStatus;
import fa.training.assessmentservice.service.AttemptService;
import fa.training.exam.contract.attempt.v1.Attempt;
import fa.training.exam.contract.attempt.v1.AttemptInternalServiceGrpc;
import fa.training.exam.contract.attempt.v1.GetAttemptRequest;
import fa.training.exam.contract.attempt.v1.GetAttemptResponse;
import io.grpc.Status;
import io.grpc.stub.StreamObserver;
import lombok.RequiredArgsConstructor;
import org.springframework.grpc.server.service.GrpcService;

import java.time.Instant;
import java.util.UUID;

@GrpcService
@RequiredArgsConstructor
public class AttemptInternalGrpcService extends AttemptInternalServiceGrpc.AttemptInternalServiceImplBase {

    private final AttemptService attempts;

    @Override
    public void getAttempt(GetAttemptRequest request, StreamObserver<GetAttemptResponse> responseObserver) {
        AttemptInfoDTO info = attempts.info(parse(request.getAttemptId()));
        responseObserver.onNext(GetAttemptResponse.newBuilder().setAttempt(toProto(info)).build());
        responseObserver.onCompleted();
    }

    private static UUID parse(String attemptId) {
        try {
            return UUID.fromString(attemptId);
        } catch (IllegalArgumentException ex) {
            throw Status.INVALID_ARGUMENT.withDescription("attempt_id must be a UUID").asRuntimeException();
        }
    }

    private static Attempt toProto(AttemptInfoDTO info) {
        Attempt.Builder attempt = Attempt.newBuilder()
                .setId(info.id().toString())
                .setAssessmentId(info.assessmentId().toString())
                .setStatus(info.status() == AttemptStatus.IN_PROGRESS
                        ? fa.training.exam.contract.attempt.v1.AttemptStatus.ATTEMPT_STATUS_IN_PROGRESS
                        : fa.training.exam.contract.attempt.v1.AttemptStatus.ATTEMPT_STATUS_SUBMITTED)
                .setStartedAt(timestamp(info.startedAt()))
                .setDeadlineAt(timestamp(info.deadlineAt()));
        if (info.userId() != null) {
            attempt.setUserId(info.userId());
        }
        if (info.participantId() != null) {
            attempt.setParticipantId(info.participantId().toString());
        }
        if (info.submittedAt() != null) {
            attempt.setSubmittedAt(timestamp(info.submittedAt()));
        }
        return attempt.build();
    }

    private static Timestamp timestamp(Instant instant) {
        return Timestamp.newBuilder().setSeconds(instant.getEpochSecond()).setNanos(instant.getNano()).build();
    }
}
