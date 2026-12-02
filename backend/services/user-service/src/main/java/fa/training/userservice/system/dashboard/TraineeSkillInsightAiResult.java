package fa.training.userservice.system.dashboard;

import java.util.List;

public record TraineeSkillInsightAiResult(
        String narrative,
        List<String> recommendedSkillCodes
) {
}
