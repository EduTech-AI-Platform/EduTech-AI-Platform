package fa.training.userservice.usermanagement.rbac.authorization;

import fa.training.userservice.security.UserPrincipal;
import fa.training.userservice.usermanagement.department.Department;
import fa.training.userservice.usermanagement.department.DepartmentRepository;
import fa.training.userservice.usermanagement.rbac.assignment.ScopeType;
import fa.training.userservice.usermanagement.rbac.assignment.UserRoleAssignment;
import fa.training.userservice.usermanagement.rbac.permission.Permission;
import fa.training.userservice.usermanagement.rbac.role.Role;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Component
@RequiredArgsConstructor
public class DepartmentScopeResolver {

    private final DepartmentRepository departmentRepository;

    public ScopeAccess resolve(UserPrincipal principal, String permissionCode) {
        if (principal == null || principal.getUser() == null) {
            return ScopeAccess.denied();
        }

        boolean global = false;
        Set<Long> roots = new HashSet<>();
        for (UserRoleAssignment assignment : principal.getUser().getRoleAssignments()) {
            Role role = assignment.getRole();
            if (!Boolean.TRUE.equals(assignment.getIsActive())
                    || role == null
                    || !Boolean.TRUE.equals(role.getIsActive())
                    || !roleHasPermission(role, permissionCode)) {
                continue;
            }

            if (assignment.getScopeType() == ScopeType.GLOBAL) {
                global = true;
            } else if (assignment.getScopeType() == ScopeType.DEPARTMENT
                    && assignment.getDepartment() != null
                    && Boolean.TRUE.equals(assignment.getDepartment().getIsActive())
                    && assignment.getDepartment().getId() != null) {
                roots.add(assignment.getDepartment().getId());
            }
        }

        if (global) {
            return new ScopeAccess(true, Set.of());
        }
        return new ScopeAccess(false, expandDepartmentTree(roots));
    }

    public Set<Long> expandDepartmentTree(Set<Long> roots) {
        if (roots == null || roots.isEmpty()) {
            return Set.of();
        }

        Set<Long> allowed = new HashSet<>(roots);
        List<Department> departments = departmentRepository.findAll();
        boolean changed;
        do {
            changed = false;
            for (Department department : departments) {
                if (!Boolean.TRUE.equals(department.getIsActive()) || department.getId() == null) {
                    continue;
                }
                Department parent = department.getParentDepartment();
                if (parent != null && allowed.contains(parent.getId())) {
                    changed |= allowed.add(department.getId());
                }
            }
        } while (changed);
        return Set.copyOf(allowed);
    }

    private boolean roleHasPermission(Role role, String code) {
        if (role.getPermissions() == null) {
            return false;
        }
        return role.getPermissions().stream()
                .filter(permission -> Boolean.TRUE.equals(permission.getIsActive()))
                .map(Permission::getCode)
                .anyMatch(permissionCode -> permissionCode != null && permissionCode.equalsIgnoreCase(code));
    }
}
