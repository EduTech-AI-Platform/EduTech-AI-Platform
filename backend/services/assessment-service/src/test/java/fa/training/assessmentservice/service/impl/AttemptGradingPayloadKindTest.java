package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.domain.QuestionRevision;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.enums.QuestionEnums.QuizType;
import fa.training.assessmentservice.exception.GradingPayloadException;
import fa.training.exam.contract.grading.v1.QuestionKind;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class AttemptGradingPayloadKindTest {

    private QuestionRevision revision(QuestionType type, QuizType quizType) {
        QuestionRevision revision = new QuestionRevision();
        revision.setType(type);
        revision.setQuizType(quizType);
        return revision;
    }

    @Test
    void quizQuestionsMapByTheirQuizType() {
        assertEquals(QuestionKind.QUESTION_KIND_SINGLE_CHOICE,
                AttemptGradingPayloadFactory.kindOf(revision(QuestionType.QUIZ, QuizType.SINGLE_CHOICE)));
        assertEquals(QuestionKind.QUESTION_KIND_MULTIPLE_CHOICE,
                AttemptGradingPayloadFactory.kindOf(revision(QuestionType.QUIZ, QuizType.MULTIPLE_CHOICE)));
        assertEquals(QuestionKind.QUESTION_KIND_TRUE_FALSE,
                AttemptGradingPayloadFactory.kindOf(revision(QuestionType.QUIZ, QuizType.TRUE_FALSE)));
        assertEquals(QuestionKind.QUESTION_KIND_SHORT_ANSWER,
                AttemptGradingPayloadFactory.kindOf(revision(QuestionType.QUIZ, QuizType.SHORT_ANSWER)));
    }

    @Test
    void essayAndCodingQuestionsIgnoreTheQuizType() {
        assertEquals(QuestionKind.QUESTION_KIND_ESSAY, AttemptGradingPayloadFactory.kindOf(revision(QuestionType.ESSAY, null)));
        assertEquals(QuestionKind.QUESTION_KIND_CODING, AttemptGradingPayloadFactory.kindOf(revision(QuestionType.CODING, null)));
    }

    @Test
    void aRevisionWithoutTypeInformationCannotBeMapped() {
        assertThrows(GradingPayloadException.class, () -> AttemptGradingPayloadFactory.kindOf(revision(null, null)));
        assertThrows(GradingPayloadException.class, () -> AttemptGradingPayloadFactory.kindOf(revision(QuestionType.QUIZ, null)));
    }
}
