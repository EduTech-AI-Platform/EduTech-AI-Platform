package fa.training.assessmentservice.support;

import com.google.protobuf.Timestamp;
import fa.training.exam.contract.grading.v1.GetAttemptGradeRequest;
import fa.training.exam.contract.grading.v1.GradeAttemptRequest;
import fa.training.exam.contract.grading.v1.GradeAttemptResponse;
import fa.training.exam.contract.grading.v1.GradeStatus;
import fa.training.exam.contract.grading.v1.GradingInternalServiceGrpc;
import io.grpc.Metadata;
import io.grpc.Server;
import io.grpc.ServerBuilder;
import io.grpc.ServerCall;
import io.grpc.ServerCallHandler;
import io.grpc.ServerInterceptor;
import io.grpc.ServerInterceptors;
import io.grpc.Status;
import io.grpc.stub.StreamObserver;

import java.io.IOException;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;

public class FakeGradingServer implements AutoCloseable {
    public enum Mode {OK, UNAVAILABLE, INVALID_ARGUMENT, SLOW}

    private static final Metadata.Key<String> TOKEN = Metadata.Key.of("x-internal-token", Metadata.ASCII_STRING_MARSHALLER);

    private final Server server;
    private final List<GradeAttemptRequest> requests = new CopyOnWriteArrayList<>();
    private final List<String> tokens = new CopyOnWriteArrayList<>();
    private volatile Mode mode = Mode.OK;

    private FakeGradingServer(String expectedToken) throws IOException {
        GradingInternalServiceGrpc.GradingInternalServiceImplBase service = new GradingInternalServiceGrpc.GradingInternalServiceImplBase() {
            @Override
            public void gradeAttempt(GradeAttemptRequest request, StreamObserver<GradeAttemptResponse> out) {
                requests.add(request);
                switch (mode) {
                    case UNAVAILABLE -> out.onError(Status.UNAVAILABLE.withDescription("grading is down").asRuntimeException());
                    case INVALID_ARGUMENT -> out.onError(Status.INVALID_ARGUMENT.withDescription("bad payload").asRuntimeException());
                    case SLOW -> {
                        sleep(1500);
                        out.onNext(response(request));
                        out.onCompleted();
                    }
                    default -> {
                        out.onNext(response(request));
                        out.onCompleted();
                    }
                }
            }

            @Override
            public void getAttemptGrade(GetAttemptGradeRequest request, StreamObserver<GradeAttemptResponse> out) {
                out.onError(Status.UNIMPLEMENTED.asRuntimeException());
            }
        };
        ServerInterceptor tokenCheck = new ServerInterceptor() {
            @Override
            public <Q, R> ServerCall.Listener<Q> interceptCall(ServerCall<Q, R> call, Metadata headers, ServerCallHandler<Q, R> next) {
                String token = headers.get(TOKEN);
                tokens.add(token == null ? "" : token);
                if (expectedToken != null && !expectedToken.equals(token)) {
                    call.close(Status.UNAUTHENTICATED.withDescription("wrong token"), new Metadata());
                    return new ServerCall.Listener<>() {
                    };
                }
                return next.startCall(call, headers);
            }
        };
        this.server = ServerBuilder.forPort(0).addService(ServerInterceptors.intercept(service, tokenCheck)).build().start();
    }

    public static FakeGradingServer start(String expectedToken) {
        try {
            return new FakeGradingServer(expectedToken);
        } catch (IOException ex) {
            throw new IllegalStateException("Cannot start the fake grading server", ex);
        }
    }

    public int port() {
        return server.getPort();
    }

    public void mode(Mode mode) {
        this.mode = mode;
    }

    public List<GradeAttemptRequest> requests() {
        return requests;
    }

    public List<GradeAttemptRequest> requestsFor(UUID attemptId) {
        return requests.stream().filter(request -> request.getAttemptId().equals(attemptId.toString())).toList();
    }

    public List<String> tokens() {
        return tokens;
    }

    public void reset() {
        requests.clear();
        tokens.clear();
        mode = Mode.OK;
    }

    @Override
    public void close() {
        server.shutdownNow();
    }

    private static GradeAttemptResponse response(GradeAttemptRequest request) {
        return GradeAttemptResponse.newBuilder()
                .setGradeId(UUID.randomUUID().toString())
                .setAttemptId(request.getAttemptId())
                .setStatus(GradeStatus.GRADE_STATUS_DRAFT)
                .setFormulaVersion("fake-v1")
                .setAutoScore("0.00")
                .setMaxAutoScore("0.00")
                .setMaxScore("0.00")
                .setGradedAt(Timestamp.newBuilder().setSeconds(1))
                .build();
    }

    private static void sleep(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
        }
    }
}
