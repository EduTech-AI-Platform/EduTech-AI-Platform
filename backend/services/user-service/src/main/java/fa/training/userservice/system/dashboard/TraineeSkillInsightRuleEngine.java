package fa.training.userservice.system.dashboard;

import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Component
public class TraineeSkillInsightRuleEngine {

    public List<DashboardInsight> evaluate(TraineeSkillMetrics metrics) {
        List<DashboardInsight> insights = new ArrayList<>();

        if (metrics.declaredSkillCodes().isEmpty()) {
            insights.add(new DashboardInsight(
                    "SKILL_PROFILE_EMPTY", InsightSeverity.MEDIUM,
                    "Your skill profile is empty",
                    "You have not added any skills to your profile yet.",
                    "Add your existing skills and self-assessed proficiency levels to give your mentor more context. This is profile guidance only.",
                    Map.of("declaredSkillCount", "0"),
                    List.of("Update your skill profile"),
                    "/trainees/" + metrics.traineeId()
            ));
        }

        if (!metrics.missingTargetSkillCodes().isEmpty()) {
            insights.add(new DashboardInsight(
                    "TARGET_SKILL_GAP", InsightSeverity.MEDIUM,
                    "Your profile is missing skills targeted by your current training",
                    "These skills targeted by your active classes are not listed in your profile: "
                            + String.join(", ", metrics.missingTargetSkillCodes()) + ".",
                    "Start with foundational materials or discuss a learning plan with your mentor. This is not an assessment of your ability.",
                    Map.of("missingTargetSkillCodes", String.join(",", metrics.missingTargetSkillCodes())),
                    List.of("Review your class target skills", "Update or confirm your skill profile"),
                    "/enrollments?traineeId=" + metrics.traineeId()
            ));
        }

        if (metrics.attendanceRecordCount() >= 3 && metrics.attendanceRate() < 80.0) {
            InsightSeverity severity = metrics.attendanceRate() < 60.0 ? InsightSeverity.HIGH : InsightSeverity.MEDIUM;
            insights.add(new DashboardInsight(
                    "TRAINEE_LOW_ATTENDANCE", severity,
                    "Attendance may affect progress toward your target skills",
                    "Your attendance rate is " + String.format(java.util.Locale.ROOT, "%.1f%%", metrics.attendanceRate())
                            + " across " + metrics.attendanceRecordCount() + " recorded sessions.",
                    "Review any missed sessions and choose one target skill to catch up on this week. This is guidance, not a judgment of your academic performance.",
                    Map.of(
                            "attendanceRate", String.format(java.util.Locale.ROOT, "%.1f%%", metrics.attendanceRate()),
                            "attendanceRecordCount", String.valueOf(metrics.attendanceRecordCount())
                    ),
                    List.of("Review your attendance history", "Plan time to catch up"),
                    "/attendances?traineeId=" + metrics.traineeId()
            ));
        }

        if (metrics.declaredSkillCodes().size() >= 6 && metrics.targetSkillCodes().size() == 1) {
            insights.add(new DashboardInsight(
                    "SKILL_FOCUS_SUGGESTION", InsightSeverity.LOW,
                    "Consider prioritizing one target skill for now",
                    "Your profile lists " + metrics.declaredSkillCodes().size() + " skills, while your active class has one target skill group.",
                    "Consider focusing most of your independent study time on a class target skill in the short term. This is a time-management suggestion only.",
                    Map.of(
                            "declaredSkillCount", String.valueOf(metrics.declaredSkillCodes().size()),
                            "targetSkillCodes", String.join(",", metrics.targetSkillCodes())
                    ),
                    List.of("Review your target skills", "Plan your study week"),
                    "/enrollments?traineeId=" + metrics.traineeId()
            ));
        }

        if (insights.isEmpty()) {
            insights.add(new DashboardInsight(
                    "SKILL_PROFILE_ALIGNED", InsightSeverity.LOW,
                    "No skill profile concerns detected",
                    "Your declared skills overlap with your target skills, and attendance is below the warning threshold.",
                    "Keep your profile up to date as you progress. This insight does not measure your actual ability.",
                    Map.of(
                            "declaredSkillCount", String.valueOf(metrics.declaredSkillCodes().size()),
                            "targetSkillCount", String.valueOf(metrics.targetSkillCodes().size())
                    ),
                    List.of("Continue tracking your progress"),
                    "/trainees/" + metrics.traineeId()
            ));
        }
        return List.copyOf(insights);
    }
}
