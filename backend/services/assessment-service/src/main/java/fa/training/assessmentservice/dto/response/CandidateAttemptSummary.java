package fa.training.assessmentservice.dto.response;

import fa.training.assessmentservice.enums.AttemptStatus;
import fa.training.assessmentservice.enums.AttemptSubmitReason;

import java.time.Instant;

public record CandidateAttemptSummary(int used, AttemptStatus latestStatus, AttemptSubmitReason latestSubmitReason,
                                      Instant lastSubmittedAt) {

    public static final CandidateAttemptSummary NONE = new CandidateAttemptSummary(0, null, null, null);
}
