package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.config.GradingClientProperties;
import fa.training.assessmentservice.exception.GradingClientException;
import fa.training.assessmentservice.support.FakeGradingServer;
import fa.training.exam.contract.grading.v1.GradeAttemptRequest;
import io.grpc.ManagedChannel;
import io.grpc.ManagedChannelBuilder;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class GrpcGradingClientTest {
    private static final String TOKEN = "grading-token";

    private FakeGradingServer server;
    private ManagedChannel channel;

    @BeforeEach
    void start() {
        server = FakeGradingServer.start(TOKEN);
        channel = ManagedChannelBuilder.forAddress("localhost", server.port()).usePlaintext().build();
    }

    @AfterEach
    void stop() {
        channel.shutdownNow();
        server.close();
    }

    private GrpcGradingClient client(String token, Duration deadline) {
        return new GrpcGradingClient(channel,
                new GradingClientProperties("localhost:" + server.port(), token, deadline, 50, Duration.ofSeconds(30), Duration.ofMinutes(30)));
    }

    private GradeAttemptRequest request() {
        return GradeAttemptRequest.newBuilder().setAttemptId(UUID.randomUUID().toString()).build();
    }

    @Test
    void sendsTheRequestWithTheInternalToken() {
        GradeAttemptRequest request = request();

        var response = client(TOKEN, Duration.ofSeconds(2)).gradeAttempt(request);

        assertEquals(request.getAttemptId(), response.getAttemptId());
        assertEquals(1, server.requestsFor(UUID.fromString(request.getAttemptId())).size());
        assertEquals(TOKEN, server.tokens().get(0));
    }

    @Test
    void aMissingOrWrongTokenIsRetryableBecauseItIsAConfigurationProblem() {
        GradingClientException blank = assertThrows(GradingClientException.class,
                () -> client("", Duration.ofSeconds(2)).gradeAttempt(request()));
        GradingClientException wrong = assertThrows(GradingClientException.class,
                () -> client("other", Duration.ofSeconds(2)).gradeAttempt(request()));

        assertTrue(blank.isRetryable(), blank.getMessage());
        assertTrue(wrong.isRetryable(), wrong.getMessage());
        assertTrue(wrong.getMessage().contains("UNAUTHENTICATED"));
    }

    @Test
    void anUnavailableServerIsRetryable() {
        server.mode(FakeGradingServer.Mode.UNAVAILABLE);

        GradingClientException error = assertThrows(GradingClientException.class,
                () -> client(TOKEN, Duration.ofSeconds(2)).gradeAttempt(request()));

        assertTrue(error.isRetryable());
        assertTrue(error.getMessage().contains("UNAVAILABLE"), error.getMessage());
    }

    @Test
    void aRejectedPayloadIsPermanent() {
        server.mode(FakeGradingServer.Mode.INVALID_ARGUMENT);

        GradingClientException error = assertThrows(GradingClientException.class,
                () -> client(TOKEN, Duration.ofSeconds(2)).gradeAttempt(request()));

        assertFalse(error.isRetryable());
        assertTrue(error.getMessage().contains("bad payload"), error.getMessage());
    }

    @Test
    void aSlowServerHitsTheDeadlineAndIsRetryable() {
        server.mode(FakeGradingServer.Mode.SLOW);

        GradingClientException error = assertThrows(GradingClientException.class,
                () -> client(TOKEN, Duration.ofMillis(200)).gradeAttempt(request()));

        assertTrue(error.isRetryable());
        assertTrue(error.getMessage().contains("DEADLINE_EXCEEDED"), error.getMessage());
    }
}
