package fa.training.assessmentservice.service.impl;

import com.google.protobuf.Timestamp;
import fa.training.assessmentservice.domain.AssessmentAttempt;
import fa.training.assessmentservice.domain.AssessmentQuestion;
import fa.training.assessmentservice.domain.AttemptAnswer;
import fa.training.assessmentservice.domain.QuestionOption;
import fa.training.assessmentservice.domain.QuestionRevision;
import fa.training.assessmentservice.exception.GradingPayloadException;
import fa.training.assessmentservice.exception.ResourceNotFoundException;
import fa.training.assessmentservice.repository.AssessmentAttemptRepository;
import fa.training.assessmentservice.repository.AssessmentQuestionRepository;
import fa.training.exam.contract.grading.v1.GradeAttemptRequest;
import fa.training.exam.contract.grading.v1.QuestionKind;
import fa.training.exam.contract.grading.v1.QuestionToGrade;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class AttemptGradingPayloadFactory {
    private final AssessmentAttemptRepository attempts;
    private final AssessmentQuestionRepository selectedQuestions;

    @Transactional(readOnly = true)
    public GradeAttemptRequest build(UUID attemptId) {
        AssessmentAttempt attempt = attempts.findById(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("Attempt not found"));
        if (attempt.getSubmittedAt() == null) {
            throw new GradingPayloadException("Attempt " + attemptId + " is not finalized yet");
        }
        UUID assessmentId = attempt.getAssessment().getId();
        Map<UUID, AttemptAnswer> answers = attempt.getAnswers().stream()
                .collect(Collectors.toMap(answer -> answer.getAssessmentQuestion().getId(), Function.identity()));

        GradeAttemptRequest.Builder request = GradeAttemptRequest.newBuilder()
                .setAttemptId(attemptId.toString())
                .setAssessmentId(assessmentId.toString())
                .setSubmittedAt(timestamp(attempt.getSubmittedAt()));
        if (attempt.getUserId() != null) {
            request.setUserId(attempt.getUserId());
        }
        if (attempt.getParticipantId() != null) {
            request.setParticipantId(attempt.getParticipantId().toString());
        }
        Long tenantId = attempt.getAssessment().getTenantId();
        if (tenantId != null) {
            request.setTenantId(tenantId);
        }

        for (AssessmentQuestion selected : selectedQuestions.findWithRevisionByAssessmentId(assessmentId)) {
            QuestionRevision revision = selected.getRevision();
            QuestionToGrade.Builder question = QuestionToGrade.newBuilder()
                    .setAssessmentQuestionId(selected.getId().toString())
                    .setKind(kindOf(revision))
                    .setPoints(revision.getPoints().setScale(2).toPlainString())
                    .setRevisionNumber(revision.getRevisionNumber());
            revision.getOptions().stream()
                    .filter(QuestionOption::isCorrect)
                    .forEach(option -> question.addCorrectOptionIds(option.getId().toString()));
            AttemptAnswer answer = answers.get(selected.getId());
            if (answer != null) {
                answer.getSelectedOptionIds().forEach(id -> question.addSelectedOptionIds(id.toString()));
                if (answer.getTextAnswer() != null) {
                    question.setTextAnswer(answer.getTextAnswer());
                }
            }
            if (question.getKind() == QuestionKind.QUESTION_KIND_SHORT_ANSWER
                    && revision.getAnswer() != null && !revision.getAnswer().isBlank()) {
                question.setCorrectText(revision.getAnswer());
            }
            request.addQuestions(question);
        }
        if (request.getQuestionsCount() == 0) {
            throw new GradingPayloadException("Assessment " + assessmentId + " has no questions to grade");
        }
        return request.build();
    }

    static QuestionKind kindOf(QuestionRevision revision) {
        if (revision.getType() == null) {
            throw new GradingPayloadException("The question revision has no type");
        }
        return switch (revision.getType()) {
            case ESSAY -> QuestionKind.QUESTION_KIND_ESSAY;
            case CODING -> QuestionKind.QUESTION_KIND_CODING;
            case QUIZ -> {
                if (revision.getQuizType() == null) {
                    throw new GradingPayloadException("The quiz question revision has no quiz type");
                }
                yield switch (revision.getQuizType()) {
                    case SINGLE_CHOICE -> QuestionKind.QUESTION_KIND_SINGLE_CHOICE;
                    case MULTIPLE_CHOICE -> QuestionKind.QUESTION_KIND_MULTIPLE_CHOICE;
                    case TRUE_FALSE -> QuestionKind.QUESTION_KIND_TRUE_FALSE;
                    case SHORT_ANSWER -> QuestionKind.QUESTION_KIND_SHORT_ANSWER;
                };
            }
        };
    }

    private Timestamp timestamp(Instant instant) {
        return Timestamp.newBuilder().setSeconds(instant.getEpochSecond()).setNanos(instant.getNano()).build();
    }
}
