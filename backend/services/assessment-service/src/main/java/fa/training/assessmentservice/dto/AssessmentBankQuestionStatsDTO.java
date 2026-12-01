package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;

import java.util.UUID;

public record AssessmentBankQuestionStatsDTO(
        UUID bankId,
        String bankName,
        QuestionType questionType,
        long availableQuestionCount,
        long availableEasyCount,
        long availableMediumCount,
        long availableHardCount
) {
}
