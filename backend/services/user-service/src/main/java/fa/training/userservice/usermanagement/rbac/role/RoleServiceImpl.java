package fa.training.userservice.usermanagement.rbac.role;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.service.BaseCrudServiceImpl;
import fa.training.userservice.base.crud.validation.ValidationContext;
import fa.training.userservice.usermanagement.rbac.permission.Permission;
import fa.training.userservice.usermanagement.rbac.permission.PermissionRepository;
import fa.training.userservice.usermanagement.rbac.assignment.UserRoleAssignmentRepository;
import fa.training.userservice.exception.BadRequestException;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.Optional;
import java.util.Set;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoleServiceImpl
        extends BaseCrudServiceImpl<Role, Long, RoleDTO, RoleFilter>
        implements RoleService {

    RoleMapper roleMapper;
    RoleRepository roleRepository;
    PermissionRepository permissionRepository;
    UserRoleAssignmentRepository assignmentRepository;

    @Override
    protected BaseCrudRepository<Role, Long> getRepository() {
        return roleRepository;
    }

    @Override
    protected BaseCrudMapper<Role, RoleDTO> getMapper() {
        return roleMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"name", "description"};
    }

    @Override
    protected void beforeCreate(Role role, RoleDTO request, ValidationContext ctx) {

        validateRoleNameUnique(request.getName(), null, ctx);
        validatePermissions(request.getPermissionIds(), ctx);

        assignPermissions(role, request.getPermissionIds());
    }

    @Override
    protected void beforeUpdate(Role role, RoleDTO request, ValidationContext ctx) {

        if (request.getName() != null) {
            validateRoleNameUnique(request.getName(), role.getId(), ctx);
        }

        if (request.getPermissionIds() != null) {
            validatePermissions(request.getPermissionIds(), ctx);
        }

        if (request.getPermissionIds() != null) {
            assignPermissions(role, request.getPermissionIds());
        }
    }

    @Override
    protected void beforeDelete(Role role) {
        if (Set.of("ADMIN", "TRAINEE", "INSTRUCTOR", "DEPARTMENT_MANAGER").contains(role.getName())) {
            throw new BadRequestException("Default roles cannot be deleted");
        }
        if (assignmentRepository.existsByRoleId(role.getId())) {
            throw new BadRequestException("A role assigned to users cannot be deleted");
        }
    }

    private void validateRoleNameUnique(String name, Long currentId, ValidationContext ctx) {

        Optional<Role> existing = roleRepository.findByName(name);

        if (existing.isPresent()
                && (currentId == null || !existing.get().getId().equals(currentId))) {

            ctx.add("name", "Role name already exists");
        }
    }

    private void validatePermissions(Set<Long> permissionIds, ValidationContext ctx) {

        if (permissionIds == null || permissionIds.isEmpty()) {
            return;
        }

        long found = permissionRepository.countByIdIn(permissionIds);

        if (found != permissionIds.size()) {
            ctx.add("permissionIds", "One or more permissions are invalid");
        }
    }

    private Set<Permission> getPermissions(Set<Long> ids) {
        return new HashSet<>(permissionRepository.findAllById(ids));
    }

    private void assignPermissions(Role role, Set<Long> permissionIds) {

        Set<Permission> permissions = getPermissions(permissionIds);

        role.getPermissions().clear();
        role.getPermissions().addAll(permissions);
    }
}
