package org.example.gradingservice.dto;

import org.example.gradingservice.enums.GradeStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record AttemptGradeSummary(
        UUID gradeId,
        UUID attemptId,
        Long userId,
        UUID participantId,
        GradeStatus status,
        BigDecimal autoScore,
        BigDecimal manualScore,
        BigDecimal maxScore,
        int pendingManualCount,
        Instant submittedAt
) {
}
