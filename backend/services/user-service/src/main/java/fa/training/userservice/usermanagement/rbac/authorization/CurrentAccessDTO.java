package fa.training.userservice.usermanagement.rbac.authorization;

import java.util.List;
import java.util.Set;

public record CurrentAccessDTO(
        Set<String> roleCodes,
        Set<String> permissionCodes,
        Set<String> globalPermissionCodes,
        List<RoleScopeDTO> roleAssignments,
        List<AccessMenuGroupDTO> menuGroups
) {
    public record RoleScopeDTO(
            String roleCode,
            String scopeType,
            Long departmentId,
            String departmentName
    ) {}

    public record AccessMenuGroupDTO(
            Long id,
            String name,
            String description,
            Integer displayOrder,
            List<AccessMenuDTO> modules
    ) {}

    public record AccessMenuDTO(
            Long id,
            String title,
            String url,
            String icon,
            String requiredPermissionCode,
            Integer displayOrder
    ) {}
}