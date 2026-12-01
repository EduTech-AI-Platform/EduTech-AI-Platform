package fa.training.assessmentservice.mapper;

import fa.training.assessmentservice.domain.AssessmentAttempt;
import fa.training.assessmentservice.domain.AssessmentQuestion;
import fa.training.assessmentservice.domain.AttemptAnswer;
import fa.training.assessmentservice.domain.QuestionOption;
import fa.training.assessmentservice.domain.QuestionRevision;
import fa.training.assessmentservice.dto.AttemptDTO;
import fa.training.assessmentservice.dto.AttemptSummaryDTO;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;

@Component
public class AttemptMapper {

    public AttemptDTO toDto(AssessmentAttempt attempt, List<AssessmentQuestion> questions, Instant now) {
        return new AttemptDTO(
                attempt.getId(),
                attempt.getAssessment().getId(),
                attempt.getAssessment().getTitle(),
                attempt.getAttemptNumber(),
                attempt.getStatus(),
                attempt.getSubmitReason(),
                attempt.getStartedAt(),
                attempt.getDeadlineAt(),
                attempt.getSubmittedAt(),
                remainingSeconds(attempt, now),
                questions.stream().map(this::toQuestion).toList(),
                attempt.getAnswers().stream()
                        .sorted(Comparator.comparing(answer -> answer.getAssessmentQuestion().getOrderIndex()))
                        .map(this::toAnswer)
                        .toList());
    }

    public AttemptSummaryDTO toSummary(AssessmentAttempt attempt) {
        return new AttemptSummaryDTO(
                attempt.getId(),
                attempt.getAttemptNumber(),
                attempt.getStatus(),
                attempt.getSubmitReason(),
                attempt.getStartedAt(),
                attempt.getDeadlineAt(),
                attempt.getSubmittedAt());
    }

    public long remainingSeconds(AssessmentAttempt attempt, Instant now) {
        if (attempt.getSubmittedAt() != null) {
            return 0;
        }
        return Math.max(0, Duration.between(now, attempt.getDeadlineAt()).getSeconds());
    }

    private AttemptDTO.Question toQuestion(AssessmentQuestion selected) {
        QuestionRevision revision = selected.getRevision();
        return new AttemptDTO.Question(
                selected.getId(),
                selected.getOrderIndex(),
                revision.getType(),
                revision.getQuizType(),
                revision.getContent(),
                revision.getPoints(),
                revision.getEstimatedDurationSeconds(),
                revision.getMinWords(),
                revision.getMaxWords(),
                revision.getOptions().stream().map(this::toOption).toList());
    }

    private AttemptDTO.Option toOption(QuestionOption option) {
        return new AttemptDTO.Option(option.getId(), option.getContent());
    }

    private AttemptDTO.Answer toAnswer(AttemptAnswer answer) {
        return new AttemptDTO.Answer(
                answer.getAssessmentQuestion().getId(),
                answer.getSelectedOptionIds().stream().sorted().toList(),
                answer.getTextAnswer(),
                answer.getSavedAt());
    }
}
