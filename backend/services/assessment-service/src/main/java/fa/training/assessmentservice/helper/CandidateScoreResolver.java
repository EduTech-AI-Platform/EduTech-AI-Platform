package fa.training.assessmentservice.helper;

import fa.training.assessmentservice.dto.response.CandidateScore;
import fa.training.assessmentservice.enums.ScoreStatus;
import fa.training.exam.contract.grading.v1.GradeStatus;
import fa.training.exam.contract.grading.v1.GradeSummary;

import java.math.BigDecimal;
import java.util.UUID;

public final class CandidateScoreResolver {

    private CandidateScoreResolver() {
    }

    public static CandidateScore resolve(UUID finishedAttemptId, CandidateGradeLookup.Grades grades) {
        if (finishedAttemptId == null) {
            return CandidateScore.NONE;
        }
        if (!grades.available()) {
            return CandidateScore.of(finishedAttemptId, ScoreStatus.UNAVAILABLE);
        }
        GradeSummary grade = grades.byAttempt().get(finishedAttemptId);
        if (grade == null) {
            return CandidateScore.of(finishedAttemptId, ScoreStatus.NOT_GRADED);
        }
        BigDecimal autoScore;
        BigDecimal manualScore;
        BigDecimal maxScore;
        try {
            autoScore = new BigDecimal(grade.getAutoScore());
            manualScore = grade.getManualScore().isBlank() ? BigDecimal.ZERO : new BigDecimal(grade.getManualScore());
            maxScore = new BigDecimal(grade.getMaxScore());
        } catch (NumberFormatException ex) {
            return CandidateScore.of(finishedAttemptId, ScoreStatus.UNAVAILABLE);
        }
        return new CandidateScore(finishedAttemptId, statusOf(grade.getPendingManualCount(), grade.getStatus()),
                autoScore, manualScore, maxScore, grade.getPendingManualCount());
    }

    public static ScoreStatus statusOf(int pendingManualCount, GradeStatus status) {
        if (pendingManualCount > 0) {
            return ScoreStatus.PENDING_MANUAL;
        }
        return switch (status) {
            case GRADE_STATUS_REVIEWED -> ScoreStatus.REVIEWED;
            case GRADE_STATUS_RELEASED -> ScoreStatus.RELEASED;
            default -> ScoreStatus.DRAFT;
        };
    }
}
