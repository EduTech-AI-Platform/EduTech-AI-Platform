package fa.training.userservice.system.dashboard;

import java.time.LocalDate;
import java.util.List;

public record TraineeSkillMetrics(
        Long traineeId,
        String traineeCode,
        int activeEnrollmentCount,
        int attendanceRecordCount,
        double attendanceRate,
        List<String> declaredSkillCodes,
        List<String> targetSkillCodes,
        List<String> missingTargetSkillCodes,
        LocalDate calculatedAt
) {
}
