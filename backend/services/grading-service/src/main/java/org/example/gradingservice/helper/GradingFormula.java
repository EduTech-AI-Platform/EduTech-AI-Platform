package org.example.gradingservice.helper;

import org.example.gradingservice.enums.GradeItemStatus;
import org.example.gradingservice.enums.GradedQuestionKind;
import org.example.gradingservice.enums.MultipleChoiceMode;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

public class GradingFormula {
    private static final BigDecimal ZERO = new BigDecimal("0.00");

    public record Outcome(GradeItemStatus status, BigDecimal awarded) {
    }

    private final MultipleChoiceMode mode;

    public GradingFormula(MultipleChoiceMode mode) {
        this.mode = mode;
    }

    public String version() {
        return mode == MultipleChoiceMode.PARTIAL ? "mcq-partial-v2" : "mcq-all-or-nothing-v2";
    }

    public static String normalize(String text) {
        return Normalizer.normalize(text.strip(), Normalizer.Form.NFC).toLowerCase(Locale.ROOT);
    }

    public Outcome grade(GradedQuestionKind kind, BigDecimal points, Set<UUID> correct, Set<UUID> selected) {
        return grade(kind, points, correct, selected, null, null);
    }

    public Outcome grade(GradedQuestionKind kind, BigDecimal points, Set<UUID> correct, Set<UUID> selected,
                         String text, String correctText) {
        if (kind == GradedQuestionKind.SHORT_ANSWER && correctText != null && !correctText.isBlank()) {
            boolean same = text != null && normalize(text).equals(normalize(correctText));
            return new Outcome(GradeItemStatus.AUTO_GRADED, same ? points : ZERO);
        }
        if (!kind.autoGraded()) {
            return new Outcome(GradeItemStatus.PENDING_MANUAL, null);
        }
        BigDecimal awarded = kind == GradedQuestionKind.MULTIPLE_CHOICE && mode == MultipleChoiceMode.PARTIAL
                ? partial(points, correct, selected)
                : allOrNothing(points, correct, selected);
        return new Outcome(GradeItemStatus.AUTO_GRADED, awarded);
    }

    private BigDecimal allOrNothing(BigDecimal points, Set<UUID> correct, Set<UUID> selected) {
        return correct.equals(selected) ? points : ZERO;
    }

    private BigDecimal partial(BigDecimal points, Set<UUID> correct, Set<UUID> selected) {
        long hits = selected.stream().filter(correct::contains).count();
        long wrong = selected.size() - hits;
        long net = Math.max(0, hits - wrong);
        return points.multiply(BigDecimal.valueOf(net))
                .divide(BigDecimal.valueOf(correct.size()), 2, RoundingMode.HALF_UP);
    }
}
