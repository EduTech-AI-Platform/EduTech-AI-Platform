package org.example.gradingservice;

import com.google.protobuf.Timestamp;
import fa.training.exam.contract.grading.v1.GetAttemptGradeRequest;
import fa.training.exam.contract.grading.v1.GradeAttemptRequest;
import fa.training.exam.contract.grading.v1.GradeAttemptResponse;
import fa.training.exam.contract.grading.v1.GradeStatus;
import fa.training.exam.contract.grading.v1.GradingInternalServiceGrpc;
import fa.training.exam.contract.grading.v1.ItemStatus;
import fa.training.exam.contract.grading.v1.QuestionKind;
import fa.training.exam.contract.grading.v1.QuestionToGrade;
import io.grpc.Metadata;
import io.grpc.Status;
import io.grpc.StatusRuntimeException;
import io.grpc.health.v1.HealthCheckRequest;
import io.grpc.health.v1.HealthCheckResponse;
import io.grpc.health.v1.HealthGrpc;
import io.grpc.stub.MetadataUtils;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.grpc.test.autoconfigure.LocalGrpcServerPort;
import org.springframework.grpc.client.GrpcChannelFactory;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class GradingInternalGrpcServiceTest extends GradingIntegrationTest {
    private static final String TOKEN = "test-internal-token";

    @LocalGrpcServerPort
    int port;
    @Autowired
    GrpcChannelFactory channels;

    private final UUID a = UUID.randomUUID();
    private final UUID b = UUID.randomUUID();

    @Test
    void everyCallNeedsTheServiceToken() {
        GradeAttemptRequest request = baseRequest(UUID.randomUUID()).addQuestions(single("2.00", a, a)).build();

        for (String token : new String[]{null, "", "wrong", TOKEN + "x", TOKEN.substring(1)}) {
            assertEquals(Status.Code.UNAUTHENTICATED, code(() -> stub(token).gradeAttempt(request)), "token: " + token);
            assertEquals(Status.Code.UNAUTHENTICATED,
                    code(() -> stub(token).getAttemptGrade(GetAttemptGradeRequest.newBuilder()
                            .setAttemptId(UUID.randomUUID().toString()).build())), "token: " + token);
        }
    }

    @Test
    void gradeAttemptReturnsTheScoresAndIsIdempotent() {
        UUID attemptId = UUID.randomUUID();
        GradeAttemptRequest request = baseRequest(attemptId)
                .addQuestions(single("2.00", a, a))
                .addQuestions(single("3.00", a, b))
                .addQuestions(QuestionToGrade.newBuilder()
                        .setAssessmentQuestionId(UUID.randomUUID().toString())
                        .setKind(QuestionKind.QUESTION_KIND_ESSAY).setPoints("5.00").setRevisionNumber(2))
                .build();

        GradeAttemptResponse first = stub(TOKEN).gradeAttempt(request);
        GradeAttemptResponse second = stub(TOKEN).gradeAttempt(request);

        assertEquals(attemptId.toString(), first.getAttemptId());
        assertEquals(GradeStatus.GRADE_STATUS_DRAFT, first.getStatus());
        assertEquals("mcq-all-or-nothing-v1", first.getFormulaVersion());
        assertEquals("2.00", first.getAutoScore());
        assertEquals("5.00", first.getMaxAutoScore());
        assertEquals("10.00", first.getMaxScore());
        assertEquals(1, first.getPendingManualCount());
        assertFalse(first.getAlreadyGraded());
        assertEquals(3, first.getResultsCount());
        assertEquals(ItemStatus.ITEM_STATUS_AUTO_GRADED, first.getResults(0).getStatus());
        assertEquals("2.00", first.getResults(0).getAwarded());
        assertEquals("0.00", first.getResults(1).getAwarded());
        assertEquals(ItemStatus.ITEM_STATUS_PENDING_MANUAL, first.getResults(2).getStatus());
        assertEquals("", first.getResults(2).getAwarded());
        assertEquals(2, first.getResults(2).getRevisionNumber());
        assertTrue(second.getAlreadyGraded());
        assertEquals(first.getGradeId(), second.getGradeId());
    }

    @Test
    void getAttemptGradeReturnsTheStoredGradeOrNotFound() {
        UUID attemptId = UUID.randomUUID();
        stub(TOKEN).gradeAttempt(baseRequest(attemptId).addQuestions(single("1.00", a, a)).build());

        GradeAttemptResponse read = stub(TOKEN).getAttemptGrade(
                GetAttemptGradeRequest.newBuilder().setAttemptId(attemptId.toString()).build());

        assertEquals("1.00", read.getAutoScore());
        assertTrue(read.getAlreadyGraded());
        assertEquals(Status.Code.NOT_FOUND, code(() -> stub(TOKEN).getAttemptGrade(
                GetAttemptGradeRequest.newBuilder().setAttemptId(UUID.randomUUID().toString()).build())));
        assertEquals(Status.Code.INVALID_ARGUMENT, code(() -> stub(TOKEN).getAttemptGrade(
                GetAttemptGradeRequest.newBuilder().setAttemptId("nope").build())));
    }

    @Test
    void malformedRequestsAreInvalidArgumentAndNameTheFields() {
        GradeAttemptRequest malformed = GradeAttemptRequest.newBuilder()
                .setAttemptId("nope")
                .setAssessmentId(UUID.randomUUID().toString())
                .setUserId(7)
                .addQuestions(QuestionToGrade.newBuilder()
                        .setAssessmentQuestionId(UUID.randomUUID().toString())
                        .setKind(QuestionKind.QUESTION_KIND_UNSPECIFIED)
                        .setPoints("1.234").setRevisionNumber(1))
                .addQuestions(single("abc", a, a))
                .build();

        StatusRuntimeException error = assertThrows(StatusRuntimeException.class, () -> stub(TOKEN).gradeAttempt(malformed));

        assertEquals(Status.Code.INVALID_ARGUMENT, error.getStatus().getCode());
        String description = error.getStatus().getDescription();
        for (String field : new String[]{"attempt_id", "submitted_at", "questions[0].kind", "questions[0].points", "questions[1].points"}) {
            assertTrue(description.contains(field), field + " missing from: " + description);
        }
    }

    @Test
    void theSameAttemptWithDifferentDataIsAFailedPrecondition() {
        UUID attemptId = UUID.randomUUID();
        UUID questionId = UUID.randomUUID();
        stub(TOKEN).gradeAttempt(baseRequest(attemptId).addQuestions(single(questionId, "2.00", a, a)).build());

        Status.Code code = code(() -> stub(TOKEN).gradeAttempt(
                baseRequest(attemptId).addQuestions(single(questionId, "2.00", a, b)).build()));

        assertEquals(Status.Code.FAILED_PRECONDITION, code);
    }

    @Test
    void healthCheckStaysOpenForProbes() {
        var health = HealthGrpc.newBlockingStub(channels.createChannel("localhost:" + port));

        assertEquals(HealthCheckResponse.ServingStatus.SERVING,
                health.check(HealthCheckRequest.getDefaultInstance()).getStatus());
    }

    private GradeAttemptRequest.Builder baseRequest(UUID attemptId) {
        return GradeAttemptRequest.newBuilder()
                .setAttemptId(attemptId.toString())
                .setAssessmentId(UUID.randomUUID().toString())
                .setUserId(7)
                .setSubmittedAt(Timestamp.newBuilder().setSeconds(SUBMITTED_AT.getEpochSecond()));
    }

    private QuestionToGrade.Builder single(String points, UUID correct, UUID selected) {
        return single(UUID.randomUUID(), points, correct, selected);
    }

    private QuestionToGrade.Builder single(UUID questionId, String points, UUID correct, UUID selected) {
        return QuestionToGrade.newBuilder()
                .setAssessmentQuestionId(questionId.toString())
                .setKind(QuestionKind.QUESTION_KIND_SINGLE_CHOICE)
                .setPoints(points)
                .setRevisionNumber(1)
                .addCorrectOptionIds(correct.toString())
                .addSelectedOptionIds(selected.toString());
    }

    private GradingInternalServiceGrpc.GradingInternalServiceBlockingStub stub(String token) {
        var stub = GradingInternalServiceGrpc.newBlockingStub(channels.createChannel("localhost:" + port));
        if (token == null) {
            return stub;
        }
        Metadata headers = new Metadata();
        headers.put(Metadata.Key.of("x-internal-token", Metadata.ASCII_STRING_MARSHALLER), token);
        return stub.withInterceptors(MetadataUtils.newAttachHeadersInterceptor(headers));
    }

    private Status.Code code(Runnable call) {
        return assertThrows(StatusRuntimeException.class, call::run).getStatus().getCode();
    }
}
