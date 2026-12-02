package fa.training.userservice.usermanagement.rbac.assignment;

public record RoleAssignmentDTO(
        Long roleId,
        String roleName,
        ScopeType scopeType,
        Long departmentId,
        String departmentName
) {}