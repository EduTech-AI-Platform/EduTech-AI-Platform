package fa.training.userservice.system.dashboard;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DepartmentDashboardStatsDTO {
    private Long departmentId;
    private String departmentName;

    private Long totalClasses;
    private Long totalTrainees;
    private Long totalInstructors;
}