package fa.training.userservice.system.dashboard;

import java.time.LocalDateTime;
import java.util.List;

public record TraineeSkillInsightResponse(
        TraineeSkillMetrics metrics,
        List<DashboardInsight> insights,
        String aiNarrative,
        InsightSource narrativeSource,
        LocalDateTime generatedAt,
        List<String> recommendedSkillCodes
) {
    public TraineeSkillInsightResponse(
            TraineeSkillMetrics metrics,
            List<DashboardInsight> insights,
            String aiNarrative,
            InsightSource narrativeSource,
            LocalDateTime generatedAt
    ) {
        this(metrics, insights, aiNarrative, narrativeSource, generatedAt, List.of());
    }
}
