package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.enums.AttemptStatus;
import fa.training.assessmentservice.enums.AttemptSubmitReason;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.enums.QuestionEnums.QuizType;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record AttemptDTO(
        UUID id,
        UUID assessmentId,
        String assessmentTitle,
        int attemptNumber,
        AttemptStatus status,
        AttemptSubmitReason submitReason,
        Instant startedAt,
        Instant deadlineAt,
        Instant submittedAt,
        long remainingSeconds,
        List<Question> questions,
        List<Answer> answers
) {

    public record Question(
            UUID id,
            int orderIndex,
            QuestionType type,
            QuizType quizType,
            String content,
            BigDecimal points,
            Integer estimatedDurationSeconds,
            Integer minWords,
            Integer maxWords,
            List<Option> options
    ) {
    }

    public record Option(UUID id, String content) {
    }

    public record Answer(UUID questionId, List<UUID> selectedOptionIds, String text, Instant savedAt) {
    }
}
