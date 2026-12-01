package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.enums.AssessmentType;

import java.util.List;

public record AssessmentAvailabilityRequest(
        List<AssessmentType> contentTypes,
        Integer questionCount,
        Integer easyCount,
        Integer mediumCount,
        Integer hardCount,
        List<AssessmentBankDTO> banks
) {
}
