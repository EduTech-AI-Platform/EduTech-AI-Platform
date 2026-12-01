package org.example.gradingservice.dto;

import org.example.gradingservice.enums.GradedQuestionKind;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

public record GradeAttemptCommand(
        UUID attemptId,
        UUID assessmentId,
        Long userId,
        UUID participantId,
        Long tenantId,
        Instant submittedAt,
        List<Question> questions
) {
    public record Question(
            UUID assessmentQuestionId,
            GradedQuestionKind kind,
            BigDecimal points,
            int revisionNumber,
            Set<UUID> correctOptionIds,
            Set<UUID> selectedOptionIds,
            String textAnswer,
            String correctText
    ) {
        public Question(UUID assessmentQuestionId, GradedQuestionKind kind, BigDecimal points, int revisionNumber,
                        Set<UUID> correctOptionIds, Set<UUID> selectedOptionIds) {
            this(assessmentQuestionId, kind, points, revisionNumber, correctOptionIds, selectedOptionIds, null, null);
        }
    }

    public String fingerprint() {
        StringBuilder text = new StringBuilder()
                .append(attemptId).append('|').append(assessmentId).append('|')
                .append(userId).append('|').append(participantId).append('|')
                .append(tenantId).append('|').append(submittedAt);
        questions.stream()
                .sorted(Comparator.comparing(question -> question.assessmentQuestionId().toString()))
                .forEach(question -> text.append('|')
                        .append(question.assessmentQuestionId()).append(':')
                        .append(question.kind()).append(':')
                        .append(question.points().toPlainString()).append(':')
                        .append(question.revisionNumber()).append(':')
                        .append(sorted(question.correctOptionIds())).append(':')
                        .append(sorted(question.selectedOptionIds()))
                        .append(typedPart(question)));
        return sha256(text.toString());
    }

    private static String typedPart(Question question) {
        boolean typed = question.textAnswer() != null && !question.textAnswer().isEmpty();
        boolean keyed = question.correctText() != null && !question.correctText().isEmpty();
        if (!typed && !keyed) {
            return "";
        }
        return ":t=" + sha256(typed ? question.textAnswer() : "") + ":k=" + sha256(keyed ? question.correctText() : "");
    }

    public static String sorted(Set<UUID> ids) {
        return ids.stream().map(UUID::toString).sorted().collect(Collectors.joining(","));
    }

    private static String sha256(String text) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is not available", ex);
        }
    }
}
