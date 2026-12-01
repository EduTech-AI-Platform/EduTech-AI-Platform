package org.example.gradingservice.dto;

import org.example.gradingservice.enums.GradeItemStatus;
import org.example.gradingservice.enums.GradeStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record AttemptGradeResult(
        UUID gradeId,
        UUID attemptId,
        GradeStatus status,
        String formulaVersion,
        BigDecimal autoScore,
        BigDecimal manualScore,
        BigDecimal maxAutoScore,
        BigDecimal maxScore,
        int pendingManualCount,
        boolean alreadyGraded,
        Instant gradedAt,
        List<Item> items
) {
    public record Item(
            UUID assessmentQuestionId,
            GradeItemStatus status,
            BigDecimal points,
            BigDecimal awarded,
            int revisionNumber,
            int manualVersion,
            String manualComment,
            String gradedByName,
            Instant manualGradedAt
    ) {
    }
}
