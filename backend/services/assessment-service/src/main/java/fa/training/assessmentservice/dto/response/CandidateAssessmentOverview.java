package fa.training.assessmentservice.dto.response;

import fa.training.assessmentservice.enums.AssessmentStatus;
import fa.training.assessmentservice.enums.AssessmentType;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

public record CandidateAssessmentOverview(UUID assessmentId, String title, AssessmentType type,
                                          Integer versionNumber, AssessmentStatus status, Integer durationMinutes,
                                          int questionCount, Map<QuestionType, Integer> questionsByType,
                                          int links, int activeLinks, int joined, int inProgress, int submitted,
                                          Instant lastActivityAt) {
}
