package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.dto.request.ManualGradeRequest;
import fa.training.assessmentservice.dto.response.AttemptGradingView;
import fa.training.assessmentservice.enums.ItemGradeStatus;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.enums.QuestionEnums.QuizType;
import fa.training.assessmentservice.enums.ScoreStatus;
import fa.training.assessmentservice.exception.GradingClientException;
import fa.training.assessmentservice.exception.ResourceNotFoundException;
import fa.training.assessmentservice.helper.AttemptGradingReader;
import fa.training.assessmentservice.helper.CandidateScoreResolver;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.service.AttemptGradingService;
import fa.training.assessmentservice.service.GradingClient;
import fa.training.exam.contract.grading.v1.GetAttemptGradeRequest;
import fa.training.exam.contract.grading.v1.GradeAttemptResponse;
import fa.training.exam.contract.grading.v1.QuestionResult;
import fa.training.exam.contract.grading.v1.SaveManualGradeRequest;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AttemptGradingServiceImpl implements AttemptGradingService {
    private static final Logger log = LoggerFactory.getLogger(AttemptGradingServiceImpl.class);

    private final AttemptGradingReader reader;
    private final GradingClient grading;

    @Override
    public AttemptGradingView view(CurrentActor actor, UUID assessmentId, UUID attemptId) {
        AttemptGradingReader.Snapshot snapshot = reader.read(actor, assessmentId, attemptId);
        Optional<GradeAttemptResponse> grade;
        try {
            grade = grading.getAttemptGrade(GetAttemptGradeRequest.newBuilder().setAttemptId(attemptId.toString()).build());
        } catch (GradingClientException ex) {
            log.warn("Cannot read the grade of attempt {} ({})", attemptId, ex.toString());
            return compose(snapshot, ScoreStatus.UNAVAILABLE, null, null, null, 0, Map.of());
        }
        if (grade.isEmpty()) {
            return compose(snapshot, ScoreStatus.NOT_GRADED, null, null, null, 0, Map.of());
        }
        GradeAttemptResponse found = grade.get();
        BigDecimal autoScore;
        BigDecimal manualScore;
        BigDecimal maxScore;
        try {
            autoScore = new BigDecimal(found.getAutoScore());
            manualScore = found.getManualScore().isBlank() ? BigDecimal.ZERO : new BigDecimal(found.getManualScore());
            maxScore = new BigDecimal(found.getMaxScore());
        } catch (NumberFormatException ex) {
            return compose(snapshot, ScoreStatus.UNAVAILABLE, null, null, null, 0, Map.of());
        }
        Map<UUID, QuestionResult> results = found.getResultsList().stream()
                .collect(Collectors.toMap(result -> UUID.fromString(result.getAssessmentQuestionId()), Function.identity()));
        ScoreStatus status = CandidateScoreResolver.statusOf(found.getPendingManualCount(), found.getStatus());
        return compose(snapshot, status, autoScore, manualScore, maxScore, found.getPendingManualCount(), results);
    }

    @Override
    public AttemptGradingView saveGrade(CurrentActor actor, UUID assessmentId, UUID attemptId, UUID questionId,
                                        ManualGradeRequest request) {
        AttemptGradingReader.Snapshot snapshot = reader.read(actor, assessmentId, attemptId);
        if (snapshot.questions().stream().noneMatch(question -> question.assessmentQuestionId().equals(questionId))) {
            throw new ResourceNotFoundException("Question not found in this attempt");
        }
        Long graderId = actor.requireUserId();
        String graderName = actor.displayName() == null || actor.displayName().isBlank()
                ? "User #" + graderId : actor.displayName().strip();
        SaveManualGradeRequest.Builder save = SaveManualGradeRequest.newBuilder()
                .setAttemptId(attemptId.toString())
                .setAssessmentQuestionId(questionId.toString())
                .setScore(request.score().toPlainString())
                .setExpectedVersion(request.expectedVersion())
                .setGraderUserId(graderId)
                .setGraderName(graderName);
        if (request.comment() != null) {
            save.setComment(request.comment());
        }
        if (request.reason() != null) {
            save.setReason(request.reason());
        }
        grading.saveManualGrade(save.build());
        return view(actor, assessmentId, attemptId);
    }

    private static AttemptGradingView compose(AttemptGradingReader.Snapshot snapshot, ScoreStatus status,
                                              BigDecimal autoScore, BigDecimal manualScore, BigDecimal maxScore,
                                              int pendingManualCount,
                                              Map<UUID, QuestionResult> results) {
        List<AttemptGradingView.Item> items = snapshot.questions().stream()
                .map(question -> item(question, results.get(question.assessmentQuestionId())))
                .toList();
        return new AttemptGradingView(snapshot.attemptId(), snapshot.attemptNumber(), snapshot.submittedAt(),
                snapshot.submitReason(), snapshot.candidateName(), snapshot.candidateEmail(), status, autoScore,
                manualScore, maxScore, pendingManualCount, items);
    }

    private static AttemptGradingView.Item item(AttemptGradingReader.Question question, QuestionResult result) {
        ItemGradeStatus status = null;
        BigDecimal awarded = null;
        int manualVersion = 0;
        String manualComment = null;
        String gradedByName = null;
        Instant manualGradedAt = null;
        if (result != null) {
            status = switch (result.getStatus()) {
                case ITEM_STATUS_AUTO_GRADED -> ItemGradeStatus.AUTO_GRADED;
                case ITEM_STATUS_PENDING_MANUAL -> ItemGradeStatus.PENDING_MANUAL;
                case ITEM_STATUS_MANUAL_GRADED -> ItemGradeStatus.MANUAL_GRADED;
                default -> null;
            };
            awarded = status == ItemGradeStatus.AUTO_GRADED || status == ItemGradeStatus.MANUAL_GRADED
                    ? decimal(result.getAwarded()) : null;
            if (status == ItemGradeStatus.MANUAL_GRADED) {
                manualVersion = result.getManualVersion();
                manualComment = result.getManualComment().isEmpty() ? null : result.getManualComment();
                gradedByName = result.getGradedByName().isEmpty() ? null : result.getGradedByName();
                manualGradedAt = result.hasManualGradedAt()
                        ? Instant.ofEpochSecond(result.getManualGradedAt().getSeconds(), result.getManualGradedAt().getNanos())
                        : null;
            }
        }
        boolean choice = question.type() == QuestionType.QUIZ && question.quizType() != QuizType.SHORT_ANSWER;
        List<AttemptGradingView.Choice> choices = choice
                ? question.options().stream()
                .map(option -> new AttemptGradingView.Choice(option.text(), option.selected(), option.correct()))
                .toList()
                : List.of();
        return new AttemptGradingView.Item(question.assessmentQuestionId(), question.orderIndex(), question.type(),
                question.quizType(), question.prompt(), question.points(), status, awarded,
                choice ? null : question.answerText(), question.expectedAnswer(), question.minWords(),
                question.maxWords(), choices, manualVersion, manualComment, gradedByName, manualGradedAt);
    }

    private static BigDecimal decimal(String value) {
        try {
            return new BigDecimal(value);
        } catch (NumberFormatException ex) {
            return null;
        }
    }
}
