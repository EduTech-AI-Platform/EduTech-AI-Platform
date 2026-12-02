package fa.training.userservice.usermanagement.rbac.trainee;

import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.mapper.BaseMapperConfig;
import fa.training.userservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.userservice.usermanagement.department.Department;
import fa.training.userservice.usermanagement.rbac.role.Role;
import fa.training.userservice.usermanagement.rbac.skill.Skill;
import fa.training.userservice.usermanagement.rbac.user.User;
import org.mapstruct.BeanMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface TraineeMapper extends BaseCrudMapper<Trainee, TraineeDTO> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "user", ignore = true)
    @Mapping(target = "skills", ignore = true)
    Trainee toEntity(TraineeDTO request);

    @Override
    @Mapping(target = "userId", source = "user.id")
    @Mapping(target = "email", source = "user.email")
    @Mapping(target = "firstName", source = "user.firstName")
    @Mapping(target = "lastName", source = "user.lastName")
    @Mapping(target = "userCode", source = "user.userCode")
    @Mapping(target = "phone", source = "user.phone")
    @Mapping(target = "dateOfBirth", source = "user.dateOfBirth")
    @Mapping(target = "gender", source = "user.gender")
    @Mapping(target = "address", source = "user.address")
    @Mapping(target = "status", source = "user.status")
    @Mapping(target = "invitationEmailStatus", source = "user.invitationEmailStatus")
    @Mapping(target = "departmentIds", expression = "java(mapDepartmentIds(trainee.getUser()))")
    @Mapping(target = "departmentNames", expression = "java(mapDepartmentNames(trainee.getUser()))")
    @Mapping(target = "roleIds", expression = "java(mapRoleIds(trainee.getUser()))")
    @Mapping(target = "skillIds", expression = "java(mapSkillIds(trainee.getUser()))")
    @Mapping(target = "skillNames", expression = "java(mapSkillNames(trainee.getUser()))")
    @Mapping(target = "skills", ignore = true)
    @Mapping(target = "userType", constant = "TRAINEE")
    TraineeDTO toResponse(Trainee trainee);

    @Override
    @Mapping(target = "user", ignore = true)
    @Mapping(target = "skills", ignore = true)
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    void update(@MappingTarget Trainee trainee, TraineeDTO dto);

    default List<Long> mapDepartmentIds(User user) {
        if (user == null) {
            return null;
        }
        return user.getAllDepartments().stream()
                .map(Department::getId)
                .collect(Collectors.toList());
    }

    default List<String> mapDepartmentNames(User user) {
        if (user == null) {
            return null;
        }
        return user.getAllDepartments().stream()
                .map(Department::getName)
                .collect(Collectors.toList());
    }

    default Set<Long> mapRoleIds(User user) {
        if (user == null || user.getRoles() == null) {
            return null;
        }
        return user.getRoles().stream()
                .map(Role::getId)
                .collect(Collectors.toSet());
    }

    default Set<Long> mapSkillIds(User user) {
        if (user == null || user.getSkills() == null) {
            return null;
        }
        return user.getSkills().stream()
                .map(Skill::getId)
                .collect(Collectors.toSet());
    }

    default List<String> mapSkillNames(User user) {
        if (user == null || user.getSkills() == null) {
            return null;
        }
        return user.getSkills().stream()
                .map(Skill::getName)
                .sorted()
                .collect(Collectors.toList());
    }
}
