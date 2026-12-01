package fa.training.assessmentservice.question;

import static fa.training.assessmentservice.question.QuestionFixtures.*;

import fa.training.assessmentservice.dto.*;
import fa.training.assessmentservice.dto.QuestionDtos.*;
import fa.training.assessmentservice.enums.QuestionEnums.*;
import fa.training.assessmentservice.exception.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import fa.training.assessmentservice.helper.QuestionRules;
import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

class QuestionRulesTest {
    private final QuestionRules rules = new QuestionRules();
    private QuestionDTO quiz(QuizType subtype, List<QuestionOptionDTO> options) {
        return question(UUID.randomUUID(), "q-001", QuestionType.QUIZ, subtype, Difficulty.EASY,
            "Which Java types are primitive?", null, BigDecimal.ONE, 90, null, null, null, options, null);
    }
    @Test void draftMayLackCorrectAnswerButActivationMustRejectIt() {
        var request = quiz(QuizType.MULTIPLE_CHOICE, List.of(option("int", false), option("String", false)));
        assertDoesNotThrow(() -> rules.validate(request, false));
        assertThrows(BusinessValidationException.class, () -> rules.validate(request, true));
    }
    @Test void multipleChoiceAllowsOneSeveralOrAllCorrectOptions() {
        for (var options : List.of(
            List.of(option("int", true), option("String", false)),
            List.of(option("int", true), option("boolean", true)))) {
            assertDoesNotThrow(() -> rules.validate(quiz(QuizType.MULTIPLE_CHOICE, options), true));
        }
    }
    @Test void singleChoiceRejectsMultipleCorrectAnswersEvenInDraft() {
        assertThrows(BusinessValidationException.class, () -> rules.validate(quiz(QuizType.SINGLE_CHOICE,
            List.of(option("int", true), option("boolean", true))), false));
    }
    @Test void quizOptionsRejectDuplicateContentIgnoringCaseAndWhitespace() {
        var request = quiz(QuizType.MULTIPLE_CHOICE,
            List.of(option("Correct   Answer", true), option("  correct answer  ", false)));
        var problem = assertThrows(BusinessValidationException.class, () -> rules.validate(request, false));
        assertTrue(problem.getErrors().containsKey("options[1].content"));
        assertTrue(problem.getErrors().get("options[1].content").get(0).contains("options[0]"));
    }
    @Test void quizOptionsAllowDifferentContentAfterNormalization() {
        var request = quiz(QuizType.MULTIPLE_CHOICE,
            List.of(option("Correct answer", true), option("Incorrect answer", false)));
        assertDoesNotThrow(() -> rules.validate(request, false));
    }
    @Test void trueFalseReportsDuplicateAnswerFieldClearly() {
        var request = quiz(QuizType.TRUE_FALSE,
            List.of(option("True", true), option(" TRUE ", false)));
        var problem = assertThrows(BusinessValidationException.class, () -> rules.validate(request, false));
        assertEquals("Option duplicates options[0]", problem.getErrors().get("options[1].content").get(0));
    }
    @Test void trueFalseRequiresCanonicalPairAndOneCorrectWhenActive() {
        assertDoesNotThrow(() -> rules.validate(quiz(QuizType.TRUE_FALSE,
            List.of(option("True", true), option("False", false))), true));
        assertThrows(BusinessValidationException.class, () -> rules.validate(quiz(QuizType.TRUE_FALSE,
            List.of(option("Yes", true), option("No", false))), true));
    }
    @Test void collectsIndependentFieldErrorsAndRejectsPointRounding() {
        var request = question(null, "", null, null, null, "", null,
            new BigDecimal("1.001"), 1, null, null, null, List.of(), null);
        var problem = assertThrows(BusinessValidationException.class, () -> rules.validate(request, false));
        assertTrue(problem.getErrors().size() >= 6);
        assertTrue(problem.getErrors().containsKey("points"));
    }
    @Test void staleVersionAndMissingVersionHaveDifferentErrors() {
        assertThrows(BadRequestException.class, () -> rules.version(1L, 2L));
        assertThrows(BusinessValidationException.class, () -> rules.version(null, 2L));
    }
    @Test void searchNormalizationHandlesVietnameseAndCase() {
        assertEquals("sap xep du lieu", QuestionRules.normalize("SẮP XẾP DỮ LIỆU"));
    }
}

