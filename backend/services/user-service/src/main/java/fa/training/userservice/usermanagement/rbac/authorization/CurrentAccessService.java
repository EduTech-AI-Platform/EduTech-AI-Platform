package fa.training.userservice.usermanagement.rbac.authorization;

import fa.training.userservice.security.UserPrincipal;
import fa.training.userservice.system.menu.module.Module;
import fa.training.userservice.system.menu.module_groups.ModuleGroup;
import fa.training.userservice.system.menu.module_groups.ModuleGroupRepository;
import fa.training.userservice.usermanagement.rbac.assignment.ScopeType;
import fa.training.userservice.usermanagement.rbac.assignment.UserRoleAssignment;
import fa.training.userservice.usermanagement.rbac.permission.Permission;
import fa.training.userservice.usermanagement.rbac.role.Role;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class CurrentAccessService {

    private final ModuleGroupRepository moduleGroupRepository;

    @Transactional(readOnly = true)
    public CurrentAccessDTO getAccess(UserPrincipal principal) {
        Set<String> roleCodes = new LinkedHashSet<>();
        Set<String> permissionCodes = new LinkedHashSet<>();
        Set<String> globalPermissionCodes = new LinkedHashSet<>();
        List<CurrentAccessDTO.RoleScopeDTO> assignments = principal.getUser().getRoleAssignments().stream()
                .filter(assignment -> Boolean.TRUE.equals(assignment.getIsActive()))
                .filter(assignment -> assignment.getRole() != null
                        && Boolean.TRUE.equals(assignment.getRole().getIsActive()))
                .map(assignment -> toRoleScope(
                        assignment,
                        roleCodes,
                        permissionCodes,
                        globalPermissionCodes
                ))
                .toList();

        List<CurrentAccessDTO.AccessMenuGroupDTO> menus = moduleGroupRepository.findAll().stream()
                .filter(group -> Boolean.TRUE.equals(group.getIsActive()))
                .sorted(Comparator.comparing(ModuleGroup::getDisplayOrder,
                        Comparator.nullsLast(Integer::compareTo)))
                .map(group -> toMenuGroup(group, permissionCodes))
                .filter(group -> !group.modules().isEmpty())
                .toList();

        return new CurrentAccessDTO(roleCodes, permissionCodes, globalPermissionCodes, assignments, menus);
    }

    private CurrentAccessDTO.RoleScopeDTO toRoleScope(
            UserRoleAssignment assignment,
            Set<String> roleCodes,
            Set<String> permissionCodes,
            Set<String> globalPermissionCodes
    ) {
        Role role = assignment.getRole();
        roleCodes.add(role.getName());
        if (role.getPermissions() != null) {
            role.getPermissions().stream()
                    .filter(permission -> Boolean.TRUE.equals(permission.getIsActive()))
                    .map(Permission::getCode)
                    .filter(code -> code != null && !code.isBlank())
                    .forEach(code -> {
                        permissionCodes.add(code);
                        if (assignment.getScopeType() == ScopeType.GLOBAL) {
                            globalPermissionCodes.add(code);
                        }
                    });
        }
        return new CurrentAccessDTO.RoleScopeDTO(
                role.getName(),
                assignment.getScopeType().name(),
                assignment.getDepartment() == null ? null : assignment.getDepartment().getId(),
                assignment.getDepartment() == null ? null : assignment.getDepartment().getName()
        );
    }

    private CurrentAccessDTO.AccessMenuGroupDTO toMenuGroup(
            ModuleGroup group,
            Set<String> permissionCodes
    ) {
        List<CurrentAccessDTO.AccessMenuDTO> modules = group.getModules().stream()
                .filter(module -> Boolean.TRUE.equals(module.getIsActive()))
                .filter(module -> module.getRequiredPermissionCode() == null
                        || module.getRequiredPermissionCode().isBlank()
                        || permissionCodes.contains(module.getRequiredPermissionCode().trim().toUpperCase()))
                .sorted(Comparator.comparing(Module::getDisplayOrder,
                        Comparator.nullsLast(Integer::compareTo)))
                .map(module -> new CurrentAccessDTO.AccessMenuDTO(
                        module.getId(),
                        module.getTitle(),
                        module.getUrl(),
                        module.getIcon(),
                        module.getRequiredPermissionCode(),
                        module.getDisplayOrder()
                ))
                .toList();

        return new CurrentAccessDTO.AccessMenuGroupDTO(
                group.getId(),
                group.getName(),
                group.getDescription(),
                group.getDisplayOrder(),
                modules
        );
    }
}