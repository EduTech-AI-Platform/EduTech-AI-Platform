package fa.training.userservice.system.dashboard;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
@Tag(name = "Dashboard", description = "Dashboard statistics and analytics")
@SecurityRequirement(name = "bearerAuth")
public class DashboardController {

    private final DashboardService dashboardService;
    private final TraineeSkillInsightService traineeSkillInsightService;

    @GetMapping("/stats")
    @Operation(summary = "Get dashboard statistics", description = "Retrieve system-wide statistics for the dashboard")
    public ResponseEntity<DashboardStatsDTO> getDashboardStats() {
        return ResponseEntity.ok(dashboardService.getDashboardStats());
    }

    @GetMapping("/user-roles")
    @Operation(summary = "Get user distribution by role", description = "Retrieve count of users grouped by their roles")
    public ResponseEntity<List<UserRoleStatDTO>> getUserRoleStats() {
        return ResponseEntity.ok(dashboardService.getUserRoleStats());
    }

    @GetMapping("/user-status-stats")
    @Operation(summary = "Get user status statistics", description = "Retrieve count of users grouped by status")
    public ResponseEntity<List<UserStatusStatDTO>> getUserStatusStats() {
        return ResponseEntity.ok(dashboardService.getUserStatusStats());
    }

    @GetMapping("/monthly-user-stats")
    @Operation(summary = "Get monthly trainee and instructor statistics")
    public ResponseEntity<List<MonthlyUserStatDTO>> getMonthlyUserStats() {
        return ResponseEntity.ok(dashboardService.getMonthlyUserStats());
    }

    @GetMapping("/departments/{id}/stats")
    @PreAuthorize("hasAuthority('DEPARTMENT_READ') or hasAuthority('USER_READ')")
    @Operation(summary = "Get stats for a specific department", description = "Retrieve total classes, trainees, and instructors for a department")
    public ResponseEntity<DepartmentDashboardStatsDTO> getDepartmentStats(@PathVariable Long id) {
        return ResponseEntity.ok(dashboardService.getDepartmentDashboardStats(id));
    }

    @GetMapping("/trainees/{traineeId}/skill-insights")
    @PreAuthorize("hasAuthority('TRAINEE_READ')")
    @Operation(summary = "Get trainee skill insights", description = "Returns explainable trainee skill-profile and learning-engagement insights with heuristic advice")
    public ResponseEntity<TraineeSkillInsightResponse> getTraineeSkillInsights(@PathVariable Long traineeId) {
        return ResponseEntity.ok(traineeSkillInsightService.getTraineeSkillInsights(traineeId));
    }
}
