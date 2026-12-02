package fa.training.userservice.usermanagement.rbac.assignment;

import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.exception.ResourceNotFoundException;
import fa.training.userservice.usermanagement.department.Department;
import fa.training.userservice.usermanagement.department.DepartmentRepository;
import fa.training.userservice.usermanagement.rbac.authorization.PermissionAuthorizationService;
import fa.training.userservice.usermanagement.rbac.role.Role;
import fa.training.userservice.usermanagement.rbac.role.RoleRepository;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Objects;

@Service
@RequiredArgsConstructor
public class UserRoleAssignmentService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final DepartmentRepository departmentRepository;
    private final PermissionAuthorizationService authorizationService;

    @Transactional(readOnly = true)
    public List<RoleAssignmentDTO> getAssignments(Long userId) {
        authorizationService.assertPermission("USER_READ");
        User user = getUser(userId);
        authorizationService.assertEntityScope("USER_READ", user);
        return user.getRoleAssignments().stream()
                .filter(assignment -> Boolean.TRUE.equals(assignment.getIsActive()))
                .sorted(Comparator.comparing(assignment -> assignment.getRole().getName()))
                .map(assignment -> toDto(assignment.getRole(), assignment.getScopeType(), assignment.getDepartment()))
                .toList();
    }

    @Transactional
    public List<RoleAssignmentDTO> replaceAssignments(Long userId, List<RoleAssignmentRequest> requests) {
        authorizationService.assertPermission("USER_ASSIGN_ROLE");
        User user = getUser(userId);
        authorizationService.assertEntityScope("USER_UPDATE", user);

        List<RoleAssignmentRequest> assignments = requests == null ? List.of() : requests;
        for (RoleAssignmentRequest request : assignments) {
            Role role = getRole(request.getRoleId());
            if (!Boolean.TRUE.equals(role.getIsActive())) {
                throw new BadRequestException("Inactive roles cannot be assigned");
            }

            Department department = resolveDepartment(request);
            authorizationService.assertAssignmentScope(
                    "USER_ASSIGN_ROLE",
                    request.getScopeType(),
                    department == null ? null : department.getId(),
                    user.getDepartmentId()
            );
        }

        if (user.getRoleAssignments() != null) {
            user.getRoleAssignments().removeIf(existing -> assignments.stream().noneMatch(req ->
                    existing.getRole() != null
                            && Objects.equals(existing.getRole().getId(), req.getRoleId())
                            && existing.getScopeType() == req.getScopeType()
                            && ((existing.getDepartment() == null && req.getDepartmentId() == null)
                            || (existing.getDepartment() != null && Objects.equals(existing.getDepartment().getId(), req.getDepartmentId())))
            ));
        }

        for (RoleAssignmentRequest request : assignments) {
            user.assignRole(getRole(request.getRoleId()), request.getScopeType(), resolveDepartment(request));
        }
        User saved = userRepository.save(user);

        return saved.getRoleAssignments().stream()
                .sorted(Comparator.comparing(assignment -> assignment.getRole().getName()))
                .map(assignment -> toDto(assignment.getRole(), assignment.getScopeType(), assignment.getDepartment()))
                .toList();
    }

    private User getUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    private Role getRole(Long roleId) {
        return roleRepository.findById(roleId)
                .orElseThrow(() -> new ResourceNotFoundException("Role not found"));
    }

    private Department resolveDepartment(RoleAssignmentRequest request) {
        if (request.getScopeType() == ScopeType.GLOBAL) {
            if (request.getDepartmentId() != null) {
                throw new BadRequestException("Global role assignments cannot specify a department");
            }
            return null;
        }
        if (request.getScopeType() != ScopeType.DEPARTMENT || request.getDepartmentId() == null) {
            throw new BadRequestException("Department scope requires a department");
        }
        return departmentRepository.findById(request.getDepartmentId())
                .filter(department -> Boolean.TRUE.equals(department.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Department not found or inactive"));
    }

    private RoleAssignmentDTO toDto(Role role, ScopeType scopeType, Department department) {
        return new RoleAssignmentDTO(
                role.getId(),
                role.getName(),
                scopeType,
                department == null ? null : department.getId(),
                department == null ? null : department.getName()
        );
    }
}