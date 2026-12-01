package org.example.gradingservice.grpc;

import com.google.protobuf.Timestamp;
import fa.training.exam.contract.grading.v1.GetAttemptGradeRequest;
import fa.training.exam.contract.grading.v1.GradeAttemptRequest;
import fa.training.exam.contract.grading.v1.GradeAttemptResponse;
import fa.training.exam.contract.grading.v1.GradeSummary;
import fa.training.exam.contract.grading.v1.GradingInternalServiceGrpc;
import fa.training.exam.contract.grading.v1.ItemStatus;
import fa.training.exam.contract.grading.v1.ListAssessmentGradesRequest;
import fa.training.exam.contract.grading.v1.ListAssessmentGradesResponse;
import fa.training.exam.contract.grading.v1.QuestionKind;
import fa.training.exam.contract.grading.v1.QuestionResult;
import fa.training.exam.contract.grading.v1.QuestionToGrade;
import fa.training.exam.contract.grading.v1.SaveManualGradeRequest;
import io.grpc.stub.StreamObserver;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.dto.AttemptGradeResult;
import org.example.gradingservice.dto.AttemptGradeSummary;
import org.example.gradingservice.dto.GradeAttemptCommand;
import org.example.gradingservice.dto.SaveManualGradeCommand;
import org.example.gradingservice.enums.GradeItemStatus;
import org.example.gradingservice.enums.GradeStatus;
import org.example.gradingservice.enums.GradedQuestionKind;
import org.example.gradingservice.exception.BusinessValidationException;
import org.example.gradingservice.service.AutoGradingService;
import org.example.gradingservice.service.ManualGradingService;
import org.springframework.grpc.server.service.GrpcService;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@GrpcService
@RequiredArgsConstructor
public class GradingInternalGrpcService extends GradingInternalServiceGrpc.GradingInternalServiceImplBase {
    private static final int MAX_DECIMAL_PLACES = 2;
    private static final int MAX_LIST_ATTEMPT_IDS = 1000;

    private final AutoGradingService grading;
    private final ManualGradingService manualGrading;

    @Override
    public void gradeAttempt(GradeAttemptRequest request, StreamObserver<GradeAttemptResponse> responseObserver) {
        responseObserver.onNext(toProto(grading.grade(toCommand(request))));
        responseObserver.onCompleted();
    }

    @Override
    public void getAttemptGrade(GetAttemptGradeRequest request, StreamObserver<GradeAttemptResponse> responseObserver) {
        Map<String, List<String>> errors = new LinkedHashMap<>();
        UUID attemptId = uuid(errors, "attempt_id", request.getAttemptId());
        failIfAny(errors);
        responseObserver.onNext(toProto(grading.get(attemptId)));
        responseObserver.onCompleted();
    }

    @Override
    public void listAssessmentGrades(ListAssessmentGradesRequest request,
                                     StreamObserver<ListAssessmentGradesResponse> responseObserver) {
        Map<String, List<String>> errors = new LinkedHashMap<>();
        UUID assessmentId = uuid(errors, "assessment_id", request.getAssessmentId());
        Set<UUID> attemptIds = Set.of();
        if (request.getAttemptIdsCount() > MAX_LIST_ATTEMPT_IDS) {
            add(errors, "attempt_ids", "At most " + MAX_LIST_ATTEMPT_IDS + " attempt ids are allowed");
        } else {
            attemptIds = uuids(errors, "attempt_ids", request.getAttemptIdsList());
        }
        failIfAny(errors);
        ListAssessmentGradesResponse.Builder response = ListAssessmentGradesResponse.newBuilder();
        for (AttemptGradeSummary summary : grading.listByAssessment(assessmentId, attemptIds)) {
            response.addGrades(toProto(summary));
        }
        responseObserver.onNext(response.build());
        responseObserver.onCompleted();
    }

    @Override
    public void saveManualGrade(SaveManualGradeRequest request, StreamObserver<GradeAttemptResponse> responseObserver) {
        Map<String, List<String>> errors = new LinkedHashMap<>();
        UUID attemptId = uuid(errors, "attempt_id", request.getAttemptId());
        UUID questionId = uuid(errors, "assessment_question_id", request.getAssessmentQuestionId());
        BigDecimal score = decimal(errors, "score", request.getScore());
        if (request.getExpectedVersion() < 0) {
            add(errors, "expected_version", "The version must not be negative");
        }
        failIfAny(errors);
        Long graderUserId = request.getGraderUserId() == 0 ? null : request.getGraderUserId();
        responseObserver.onNext(toProto(manualGrading.save(new SaveManualGradeCommand(attemptId, questionId, score,
                request.getComment(), request.getReason(), request.getExpectedVersion(), graderUserId,
                request.getGraderName()))));
        responseObserver.onCompleted();
    }

    private GradeAttemptCommand toCommand(GradeAttemptRequest request) {
        Map<String, List<String>> errors = new LinkedHashMap<>();
        UUID attemptId = uuid(errors, "attempt_id", request.getAttemptId());
        UUID assessmentId = uuid(errors, "assessment_id", request.getAssessmentId());
        UUID participantId = request.getParticipantId().isEmpty()
                ? null : uuid(errors, "participant_id", request.getParticipantId());
        Long userId = request.getUserId() == 0 ? null : request.getUserId();
        Long tenantId = request.getTenantId() == 0 ? null : request.getTenantId();
        Instant submittedAt = null;
        if (request.hasSubmittedAt()) {
            submittedAt = Instant.ofEpochSecond(request.getSubmittedAt().getSeconds(), request.getSubmittedAt().getNanos());
        } else {
            add(errors, "submitted_at", "submitted_at is required");
        }
        List<GradeAttemptCommand.Question> questions = new ArrayList<>();
        for (int i = 0; i < request.getQuestionsCount(); i++) {
            GradeAttemptCommand.Question question = toQuestion(errors, "questions[" + i + "]", request.getQuestions(i));
            if (question != null) {
                questions.add(question);
            }
        }
        failIfAny(errors);
        return new GradeAttemptCommand(attemptId, assessmentId, userId, participantId, tenantId, submittedAt, questions);
    }

    private GradeAttemptCommand.Question toQuestion(Map<String, List<String>> errors, String path, QuestionToGrade question) {
        int before = errorCount(errors);
        UUID id = uuid(errors, path + ".assessment_question_id", question.getAssessmentQuestionId());
        GradedQuestionKind kind = kind(errors, path + ".kind", question.getKind());
        BigDecimal points = decimal(errors, path + ".points", question.getPoints());
        Set<UUID> correct = uuids(errors, path + ".correct_option_ids", question.getCorrectOptionIdsList());
        Set<UUID> selected = uuids(errors, path + ".selected_option_ids", question.getSelectedOptionIdsList());
        if (errorCount(errors) > before) {
            return null;
        }
        return new GradeAttemptCommand.Question(id, kind, points, question.getRevisionNumber(), correct, selected,
                question.getTextAnswer().isEmpty() ? null : question.getTextAnswer(),
                question.getCorrectText().isEmpty() ? null : question.getCorrectText());
    }

    private GradedQuestionKind kind(Map<String, List<String>> errors, String field, QuestionKind kind) {
        return switch (kind) {
            case QUESTION_KIND_SINGLE_CHOICE -> GradedQuestionKind.SINGLE_CHOICE;
            case QUESTION_KIND_MULTIPLE_CHOICE -> GradedQuestionKind.MULTIPLE_CHOICE;
            case QUESTION_KIND_TRUE_FALSE -> GradedQuestionKind.TRUE_FALSE;
            case QUESTION_KIND_SHORT_ANSWER -> GradedQuestionKind.SHORT_ANSWER;
            case QUESTION_KIND_ESSAY -> GradedQuestionKind.ESSAY;
            case QUESTION_KIND_CODING -> GradedQuestionKind.CODING;
            case QUESTION_KIND_UNSPECIFIED, UNRECOGNIZED -> {
                add(errors, field, "The question kind is required");
                yield null;
            }
        };
    }

    private BigDecimal decimal(Map<String, List<String>> errors, String field, String text) {
        try {
            BigDecimal value = new BigDecimal(text);
            if (value.scale() > MAX_DECIMAL_PLACES) {
                add(errors, field, "At most " + MAX_DECIMAL_PLACES + " decimal places are allowed");
                return null;
            }
            return value.setScale(MAX_DECIMAL_PLACES);
        } catch (NumberFormatException ex) {
            add(errors, field, "Not a decimal number");
            return null;
        }
    }

    private Set<UUID> uuids(Map<String, List<String>> errors, String field, List<String> texts) {
        Set<UUID> ids = new LinkedHashSet<>();
        for (String text : texts) {
            UUID id = uuid(errors, field, text);
            if (id != null) {
                ids.add(id);
            }
        }
        return ids;
    }

    private UUID uuid(Map<String, List<String>> errors, String field, String text) {
        try {
            return UUID.fromString(text);
        } catch (IllegalArgumentException ex) {
            add(errors, field, "Not a UUID");
            return null;
        }
    }

    private void add(Map<String, List<String>> errors, String field, String message) {
        errors.computeIfAbsent(field, key -> new ArrayList<>()).add(message);
    }

    private int errorCount(Map<String, List<String>> errors) {
        return errors.values().stream().mapToInt(List::size).sum();
    }

    private void failIfAny(Map<String, List<String>> errors) {
        if (!errors.isEmpty()) {
            throw new BusinessValidationException(errors);
        }
    }

    private GradeAttemptResponse toProto(AttemptGradeResult result) {
        GradeAttemptResponse.Builder response = GradeAttemptResponse.newBuilder()
                .setGradeId(result.gradeId().toString())
                .setAttemptId(result.attemptId().toString())
                .setStatus(status(result.status()))
                .setFormulaVersion(result.formulaVersion())
                .setAutoScore(result.autoScore().toPlainString())
                .setManualScore(result.manualScore().toPlainString())
                .setMaxAutoScore(result.maxAutoScore().toPlainString())
                .setMaxScore(result.maxScore().toPlainString())
                .setPendingManualCount(result.pendingManualCount())
                .setAlreadyGraded(result.alreadyGraded())
                .setGradedAt(timestamp(result.gradedAt()));
        for (AttemptGradeResult.Item item : result.items()) {
            QuestionResult.Builder question = QuestionResult.newBuilder()
                    .setAssessmentQuestionId(item.assessmentQuestionId().toString())
                    .setStatus(itemStatus(item.status()))
                    .setPoints(item.points().toPlainString())
                    .setAwarded(item.awarded() == null ? "" : item.awarded().toPlainString())
                    .setRevisionNumber(item.revisionNumber())
                    .setManualVersion(item.manualVersion());
            if (item.manualComment() != null) {
                question.setManualComment(item.manualComment());
            }
            if (item.gradedByName() != null) {
                question.setGradedByName(item.gradedByName());
            }
            if (item.manualGradedAt() != null) {
                question.setManualGradedAt(timestamp(item.manualGradedAt()));
            }
            response.addResults(question);
        }
        return response.build();
    }

    private GradeSummary toProto(AttemptGradeSummary summary) {
        GradeSummary.Builder grade = GradeSummary.newBuilder()
                .setGradeId(summary.gradeId().toString())
                .setAttemptId(summary.attemptId().toString())
                .setStatus(status(summary.status()))
                .setAutoScore(summary.autoScore().toPlainString())
                .setManualScore(summary.manualScore().toPlainString())
                .setMaxScore(summary.maxScore().toPlainString())
                .setPendingManualCount(summary.pendingManualCount())
                .setSubmittedAt(timestamp(summary.submittedAt()));
        if (summary.userId() != null) {
            grade.setUserId(summary.userId());
        }
        if (summary.participantId() != null) {
            grade.setParticipantId(summary.participantId().toString());
        }
        return grade.build();
    }

    private fa.training.exam.contract.grading.v1.GradeStatus status(GradeStatus status) {
        return switch (status) {
            case DRAFT -> fa.training.exam.contract.grading.v1.GradeStatus.GRADE_STATUS_DRAFT;
            case REVIEWED -> fa.training.exam.contract.grading.v1.GradeStatus.GRADE_STATUS_REVIEWED;
        };
    }

    private ItemStatus itemStatus(GradeItemStatus status) {
        return switch (status) {
            case AUTO_GRADED -> ItemStatus.ITEM_STATUS_AUTO_GRADED;
            case PENDING_MANUAL -> ItemStatus.ITEM_STATUS_PENDING_MANUAL;
            case MANUAL_GRADED -> ItemStatus.ITEM_STATUS_MANUAL_GRADED;
        };
    }

    private Timestamp timestamp(Instant instant) {
        return Timestamp.newBuilder().setSeconds(instant.getEpochSecond()).setNanos(instant.getNano()).build();
    }
}
