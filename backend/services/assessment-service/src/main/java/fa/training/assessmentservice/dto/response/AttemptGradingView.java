package fa.training.assessmentservice.dto.response;

import fa.training.assessmentservice.enums.AttemptSubmitReason;
import fa.training.assessmentservice.enums.ItemGradeStatus;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.enums.QuestionEnums.QuizType;
import fa.training.assessmentservice.enums.ScoreStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record AttemptGradingView(UUID attemptId, int attemptNumber, Instant submittedAt,
                                 AttemptSubmitReason submitReason, String candidateName, String candidateEmail,
                                 ScoreStatus scoreStatus, BigDecimal autoScore, BigDecimal manualScore,
                                 BigDecimal maxScore, int pendingManualCount, List<Item> items) {

    public record Item(UUID assessmentQuestionId, int orderIndex, QuestionType type, QuizType quizType,
                       String prompt, BigDecimal points, ItemGradeStatus status, BigDecimal awarded,
                       String answerText, String expectedAnswer, Integer minWords, Integer maxWords,
                       List<Choice> choices, int manualVersion, String manualComment, String gradedByName,
                       Instant manualGradedAt) {
    }

    public record Choice(String text, boolean selected, boolean correct) {
    }
}
