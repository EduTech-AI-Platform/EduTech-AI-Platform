package org.example.gradingservice.dto;

import java.math.BigDecimal;
import java.util.UUID;

public record SaveManualGradeCommand(
        UUID attemptId,
        UUID assessmentQuestionId,
        BigDecimal score,
        String comment,
        String reason,
        int expectedVersion,
        Long graderUserId,
        String graderName
) {
}
