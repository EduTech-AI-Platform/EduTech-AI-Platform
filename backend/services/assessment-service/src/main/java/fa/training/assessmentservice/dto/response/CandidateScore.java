package fa.training.assessmentservice.dto.response;

import fa.training.assessmentservice.enums.ScoreStatus;

import java.math.BigDecimal;
import java.util.UUID;

public record CandidateScore(UUID attemptId, ScoreStatus status, BigDecimal autoScore, BigDecimal manualScore,
                             BigDecimal maxScore, int pendingManualCount) {

    public static final CandidateScore NONE = new CandidateScore(null, null, null, null, null, 0);

    public static CandidateScore of(UUID attemptId, ScoreStatus status) {
        return new CandidateScore(attemptId, status, null, null, null, 0);
    }
}
