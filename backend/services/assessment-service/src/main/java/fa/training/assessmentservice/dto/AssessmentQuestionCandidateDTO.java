package fa.training.assessmentservice.dto;

import java.util.UUID;

public record AssessmentQuestionCandidateDTO(
        UUID questionId,
        UUID revisionId,
        Integer orderIndex,
        QuestionDTO question
) {
}
