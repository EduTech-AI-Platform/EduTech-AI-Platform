package fa.training.userservice.usermanagement.rbac.role;

import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.mapper.BaseMapperConfig;
import fa.training.userservice.usermanagement.rbac.permission.Permission;
import org.mapstruct.*;

import java.util.HashSet;
import java.util.Set;
import java.util.stream.Collectors;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface RoleMapper extends BaseCrudMapper<Role, RoleDTO> {

    @Override
    @Mapping(target = "permissions", ignore = true)
    Role toEntity(RoleDTO request);

    @Override
    @Mapping(target = "permissionIds", source = "permissions")
    RoleDTO toResponse(Role role);

    @Override
    @Mapping(target = "permissions", ignore = true)
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    void update(@MappingTarget Role role, RoleDTO request);

    default Set<Long> mapPermissionIds(Set<Permission> permissions) {
        if (permissions == null)
            return new HashSet<>();
        return permissions.stream()
                .map(Permission::getId)
                .collect(Collectors.toSet());
    }
}
