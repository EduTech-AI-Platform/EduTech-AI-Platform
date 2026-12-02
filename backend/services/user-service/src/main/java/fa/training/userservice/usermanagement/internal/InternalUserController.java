package fa.training.userservice.usermanagement.internal;

import fa.training.userservice.exception.ResourceNotFoundException;
import fa.training.userservice.usermanagement.department.Department;
import fa.training.userservice.usermanagement.department.DepartmentRepository;
import fa.training.userservice.usermanagement.rbac.trainee.Trainee;
import fa.training.userservice.usermanagement.rbac.trainee.TraineeRepository;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Collection;
import java.util.List;
import java.util.Set;

/**
 * Service-to-service user & trainee lookup endpoints consumed by course-service.
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/internal/users")
@Transactional(readOnly = true)
public class InternalUserController {

    private final UserRepository userRepository;
    private final TraineeRepository traineeRepository;
    private final DepartmentRepository departmentRepository;

    @GetMapping("/{id}")
    public InternalUserSummary getUser(@PathVariable Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + id));
        return toSummary(user);
    }

    @GetMapping("/batch")
    public List<InternalUserSummary> getUsersBatch(@RequestParam Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        return userRepository.findAllById(ids).stream()
                .map(this::toSummary)
                .toList();
    }

    @GetMapping("/trainees/{id}")
    public InternalTraineeSummary getTrainee(@PathVariable Long id) {
        Trainee trainee = traineeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Trainee not found with id: " + id));
        return toTraineeSummary(trainee);
    }

    @GetMapping("/trainees/by-user/{userId}")
    public InternalTraineeSummary getTraineeByUserId(@PathVariable Long userId) {
        Trainee trainee = traineeRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Trainee not found for userId: " + userId));
        return toTraineeSummary(trainee);
    }

    @GetMapping("/trainees/by-code/{code}")
    public InternalTraineeSummary getTraineeByCode(@PathVariable String code) {
        Trainee trainee = traineeRepository.findByTraineeCode(code)
                .orElseThrow(() -> new ResourceNotFoundException("Trainee not found with code: " + code));
        return toTraineeSummary(trainee);
    }

    @GetMapping("/trainees/by-email")
    public InternalTraineeSummary getTraineeByEmail(@RequestParam String email) {
        Trainee trainee = traineeRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Trainee not found with email: " + email));
        return toTraineeSummary(trainee);
    }

    @GetMapping("/trainees/batch")
    public List<InternalTraineeSummary> getTraineesBatch(@RequestParam Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        return traineeRepository.findAllById(ids).stream()
                .map(this::toTraineeSummary)
                .toList();
    }

    @GetMapping("/departments/{id}")
    public InternalDepartmentSummary getDepartment(@PathVariable Long id) {
        Department dept = departmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Department not found with id: " + id));
        return new InternalDepartmentSummary(dept.getId(), dept.getCode(), dept.getName(), dept.getIsActive());
    }

    private InternalUserSummary toSummary(User user) {
        List<String> roleCodes = user.getRoleAssignments() == null
                ? List.of()
                : user.getRoleAssignments().stream()
                        .filter(a -> Boolean.TRUE.equals(a.getIsActive()) && a.getRole() != null && Boolean.TRUE.equals(a.getRole().getIsActive()))
                        .map(a -> a.getRole().getName())
                        .distinct()
                        .toList();
        return new InternalUserSummary(
                user.getId(),
                user.getUserCode(),
                user.getEmail(),
                user.getFirstName(),
                user.getLastName(),
                user.getFullName(),
                user instanceof Trainee t ? t.getAccount() : null,
                user.getAvatarUrl(),
                user.getIsActive(),
                roleCodes
        );
    }

    private InternalTraineeSummary toTraineeSummary(Trainee t) {
        return new InternalTraineeSummary(
                t.getId(),
                t.getUserCode(),
                t.getTraineeCode(),
                t.getEmail(),
                t.getFirstName(),
                t.getLastName(),
                t.getFullName(),
                t.getAccount(),
                t.getPhone(),
                t.getAcademicStatus() != null ? t.getAcademicStatus().name() : null,
                t.getIsActive()
        );
    }

    public record InternalUserSummary(
            Long id,
            String userCode,
            String email,
            String firstName,
            String lastName,
            String fullName,
            String account,
            String avatarUrl,
            Boolean isActive,
            List<String> roleCodes
    ) {}

    public record InternalTraineeSummary(
            Long id,
            String userCode,
            String traineeCode,
            String email,
            String firstName,
            String lastName,
            String fullName,
            String account,
            String phone,
            String academicStatus,
            Boolean isActive
    ) {}

    public record InternalDepartmentSummary(
            Long id,
            String code,
            String name,
            Boolean isActive
    ) {}
}
