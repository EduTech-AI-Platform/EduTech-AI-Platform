package fa.training.userservice.system.dashboard;

import java.util.List;
import java.util.Map;

public record DashboardInsight(
        String code,
        InsightSeverity severity,
        String title,
        String reason,
        String advice,
        Map<String, String> evidence,
        List<String> suggestedActions,
        String drillDownPath
) {
}
