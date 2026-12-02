package fa.training.userservice.usermanagement.department;

import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.mapper.BaseMapperConfig;
import fa.training.userservice.base.crud.mapper.IgnoreAuditFields;
import org.mapstruct.*;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface DepartmentMapper extends BaseCrudMapper<Department, DepartmentDTO> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "location.id", source = "locationId")
    @Mapping(target = "parentDepartment.id", source = "parentDepartmentId")
    @Mapping(target = "subDepartments", ignore = true)
    @Mapping(target = "users", ignore = true)
    @Mapping(target = "members", ignore = true)
    Department toEntity(DepartmentDTO dto);

    @Override
    @Mapping(target = "locationId", source = "location.id")
    @Mapping(target = "locationName", source = "location.locationName")
    @Mapping(target = "parentDepartmentId", source = "parentDepartment.id")
    @Mapping(target = "parentDepartmentName", source = "parentDepartment.name")
    @Mapping(target = "userCount", expression = "java(entity.getMembers() != null && !entity.getMembers().isEmpty() ? entity.getMembers().size() : (entity.getUsers() != null ? entity.getUsers().size() : 0))")
    DepartmentDTO toResponse(Department entity);

    @Override
    @Mapping(target = "location.id", source = "locationId")
    @Mapping(target = "parentDepartment.id", source = "parentDepartmentId")
    @Mapping(target = "subDepartments", ignore = true)
    @Mapping(target = "users", ignore = true)
    @Mapping(target = "members", ignore = true)
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    void update(@MappingTarget Department entity, DepartmentDTO dto);
}
