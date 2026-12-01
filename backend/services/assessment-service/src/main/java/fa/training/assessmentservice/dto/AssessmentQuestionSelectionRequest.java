package fa.training.assessmentservice.dto;

import java.util.List;
import java.util.UUID;

public record AssessmentQuestionSelectionRequest(
        List<QuestionReference> questions,
        boolean complete
) {
    public record QuestionReference(UUID questionId, UUID revisionId) {
    }
}
