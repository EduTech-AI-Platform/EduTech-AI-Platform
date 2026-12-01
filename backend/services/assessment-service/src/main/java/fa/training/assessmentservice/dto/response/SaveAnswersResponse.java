package fa.training.assessmentservice.dto.response;

import java.time.Instant;

public record SaveAnswersResponse(Instant savedAt, long remainingSeconds, int answeredCount) {
}
