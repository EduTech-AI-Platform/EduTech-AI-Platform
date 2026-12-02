package fa.training.userservice.system.dashboard;

import fa.training.userservice.system.menu.module.ModuleRepository;
import fa.training.userservice.system.menu.module_groups.ModuleGroupRepository;
import fa.training.userservice.usermanagement.department.Department;
import fa.training.userservice.usermanagement.department.DepartmentRepository;
import fa.training.userservice.usermanagement.managedtrainee.CourseQueryClient;
import fa.training.userservice.usermanagement.rbac.role.RoleRepository;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import fa.training.userservice.usermanagement.rbac.user.UserType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DashboardService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final ModuleGroupRepository moduleGroupRepository;
    private final ModuleRepository moduleRepository;
    private final DepartmentRepository departmentRepository;
    private final CourseQueryClient courseQueryClient;

    public DashboardStatsDTO getDashboardStats() {
        DashboardStatsDTO stats = new DashboardStatsDTO();
        stats.setTotalUsers(userRepository.count());
        stats.setTotalRoles(roleRepository.count());
        stats.setTotalMenus(moduleGroupRepository.count());
        stats.setTotalMenuItems(moduleRepository.count());
        stats.setActiveUsers(userRepository.countByIsActive(true));
        stats.setActiveRoles(roleRepository.countByIsActive(true));
        stats.setActiveMenus((long) moduleRepository.findByIsActive(true).size());
        return stats;
    }

    public List<UserRoleStatDTO> getUserRoleStats() {
        return userRepository.countUsersByRole();
    }

    public List<UserStatusStatDTO> getUserStatusStats() {
        return userRepository.countUsersByStatus();
    }

    public List<MonthlyUserStatDTO> getMonthlyUserStats() {
        List<String> allMonths = List.of(
                "Jan", "Feb", "Mar", "Apr", "May", "Jun",
                "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
        );

        Map<Integer, Long> traineeMap = userRepository.countTraineesByMonth().stream()
                .filter(r -> r != null && r[0] != null && r[1] != null)
                .collect(Collectors.toMap(
                        r -> ((Number) r[0]).intValue(),
                        r -> ((Number) r[1]).longValue(),
                        (a, b) -> a
                ));

        Map<Integer, Long> instructorMap = userRepository.countInstructorsByMonth().stream()
                .filter(r -> r != null && r[0] != null && r[1] != null)
                .collect(Collectors.toMap(
                        r -> ((Number) r[0]).intValue(),
                        r -> ((Number) r[1]).longValue(),
                        (a, b) -> a
                ));

        List<MonthlyUserStatDTO> result = new ArrayList<>();
        for (int i = 0; i < allMonths.size(); i++) {
            int monthNum = i + 1;
            result.add(new MonthlyUserStatDTO(
                    allMonths.get(i),
                    traineeMap.getOrDefault(monthNum, 0L),
                    instructorMap.getOrDefault(monthNum, 0L)
            ));
        }
        return result;
    }

    public DepartmentDashboardStatsDTO getDepartmentDashboardStats(Long departmentId) {
        Department department = departmentRepository.findById(departmentId)
                .orElseThrow(() -> new RuntimeException("Department not found with id: " + departmentId));

        Long totalTrainees = userRepository.countByDepartment_IdAndUserType(departmentId, UserType.TRAINEE);
        Long totalInstructors = userRepository.countByDepartment_IdAndUserType(departmentId, UserType.INSTRUCTOR);
        Long totalClasses = courseQueryClient.countClassesByDepartmentId(departmentId);

        return DepartmentDashboardStatsDTO.builder()
                .departmentId(department.getId())
                .departmentName(department.getName())
                .totalClasses(totalClasses != null ? totalClasses : 0L)
                .totalTrainees(totalTrainees != null ? totalTrainees : 0L)
                .totalInstructors(totalInstructors != null ? totalInstructors : 0L)
                .build();
    }
}
