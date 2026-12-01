package org.example.gradingservice;

import org.example.gradingservice.enums.GradeItemStatus;
import org.example.gradingservice.enums.GradedQuestionKind;
import org.example.gradingservice.enums.MultipleChoiceMode;
import org.example.gradingservice.helper.GradingFormula;
import org.example.gradingservice.helper.GradingFormula.Outcome;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class GradingFormulaTest {
    private static final UUID A = UUID.fromString("00000000-0000-0000-0000-00000000000a");
    private static final UUID B = UUID.fromString("00000000-0000-0000-0000-00000000000b");
    private static final UUID C = UUID.fromString("00000000-0000-0000-0000-00000000000c");
    private static final UUID D = UUID.fromString("00000000-0000-0000-0000-00000000000d");
    private static final BigDecimal TWO = new BigDecimal("2.00");
    private static final BigDecimal THREE = new BigDecimal("3.00");

    private final GradingFormula strict = new GradingFormula(MultipleChoiceMode.ALL_OR_NOTHING);
    private final GradingFormula lenient = new GradingFormula(MultipleChoiceMode.PARTIAL);

    private BigDecimal awarded(GradingFormula formula, GradedQuestionKind kind, BigDecimal points, Set<UUID> correct, Set<UUID> selected) {
        Outcome outcome = formula.grade(kind, points, correct, selected);
        assertEquals(GradeItemStatus.AUTO_GRADED, outcome.status());
        return outcome.awarded();
    }

    @Test
    void singleChoiceGetsFullPointsOnlyForTheCorrectOption() {
        assertEquals(TWO, awarded(strict, GradedQuestionKind.SINGLE_CHOICE, TWO, Set.of(A), Set.of(A)));
        assertEquals(new BigDecimal("0.00"), awarded(strict, GradedQuestionKind.SINGLE_CHOICE, TWO, Set.of(A), Set.of(B)));
        assertEquals(new BigDecimal("0.00"), awarded(strict, GradedQuestionKind.SINGLE_CHOICE, TWO, Set.of(A), Set.of()));
    }

    @Test
    void trueFalseWorksLikeSingleChoice() {
        assertEquals(TWO, awarded(strict, GradedQuestionKind.TRUE_FALSE, TWO, Set.of(B), Set.of(B)));
        assertEquals(new BigDecimal("0.00"), awarded(strict, GradedQuestionKind.TRUE_FALSE, TWO, Set.of(B), Set.of(A)));
    }

    @Test
    void multipleChoiceAllOrNothingNeedsExactlyTheCorrectSet() {
        Set<UUID> correct = Set.of(A, B);

        assertEquals(THREE, awarded(strict, GradedQuestionKind.MULTIPLE_CHOICE, THREE, correct, Set.of(B, A)));
        assertEquals(new BigDecimal("0.00"), awarded(strict, GradedQuestionKind.MULTIPLE_CHOICE, THREE, correct, Set.of(A)));
        assertEquals(new BigDecimal("0.00"), awarded(strict, GradedQuestionKind.MULTIPLE_CHOICE, THREE, correct, Set.of(A, B, C)));
        assertEquals(new BigDecimal("0.00"), awarded(strict, GradedQuestionKind.MULTIPLE_CHOICE, THREE, correct, Set.of()));
    }

    @Test
    void multipleChoicePartialScalesWithCorrectMinusWrongSelections() {
        Set<UUID> correct = Set.of(A, B, C);

        assertEquals(new BigDecimal("1.00"), awarded(lenient, GradedQuestionKind.MULTIPLE_CHOICE, THREE, correct, Set.of(A)));
        assertEquals(new BigDecimal("2.00"), awarded(lenient, GradedQuestionKind.MULTIPLE_CHOICE, THREE, correct, Set.of(A, B)));
        assertEquals(new BigDecimal("3.00"), awarded(lenient, GradedQuestionKind.MULTIPLE_CHOICE, THREE, correct, Set.of(A, B, C)));
        assertEquals(new BigDecimal("1.00"), awarded(lenient, GradedQuestionKind.MULTIPLE_CHOICE, THREE, correct, Set.of(A, B, D)));
        assertEquals(new BigDecimal("0.00"), awarded(lenient, GradedQuestionKind.MULTIPLE_CHOICE, THREE, correct, Set.of(A, D)));
        assertEquals(new BigDecimal("0.00"), awarded(lenient, GradedQuestionKind.MULTIPLE_CHOICE, THREE, correct, Set.of(D)));
        assertEquals(new BigDecimal("0.00"), awarded(lenient, GradedQuestionKind.MULTIPLE_CHOICE, THREE, correct, Set.of()));
    }

    @Test
    void partialCreditIsRoundedToTwoDecimals() {
        Set<UUID> correct = Set.of(A, B, C);
        BigDecimal one = new BigDecimal("1.00");

        assertEquals(new BigDecimal("0.33"), awarded(lenient, GradedQuestionKind.MULTIPLE_CHOICE, one, correct, Set.of(A)));
        assertEquals(new BigDecimal("0.67"), awarded(lenient, GradedQuestionKind.MULTIPLE_CHOICE, one, correct, Set.of(A, B)));
    }

    @Test
    void partialModeLeavesSingleChoiceAllOrNothing() {
        assertEquals(new BigDecimal("0.00"), awarded(lenient, GradedQuestionKind.SINGLE_CHOICE, TWO, Set.of(A), Set.of(B)));
        assertEquals(TWO, awarded(lenient, GradedQuestionKind.SINGLE_CHOICE, TWO, Set.of(A), Set.of(A)));
    }

    @Test
    void openQuestionsAreLeftForManualGrading() {
        for (GradedQuestionKind kind : new GradedQuestionKind[]{
                GradedQuestionKind.SHORT_ANSWER, GradedQuestionKind.ESSAY, GradedQuestionKind.CODING}) {
            Outcome outcome = strict.grade(kind, TWO, Set.of(), Set.of());

            assertEquals(GradeItemStatus.PENDING_MANUAL, outcome.status());
            assertNull(outcome.awarded());
        }
    }

    @Test
    void versionNamesTheModeInUse() {
        assertEquals("mcq-all-or-nothing-v1", strict.version());
        assertEquals("mcq-partial-v1", lenient.version());
    }
}
