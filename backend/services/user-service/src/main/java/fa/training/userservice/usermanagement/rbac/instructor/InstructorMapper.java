package fa.training.userservice.usermanagement.rbac.instructor;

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
public interface InstructorMapper extends BaseCrudMapper<Instructor, InstructorDTO> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "user", ignore = true)
    @Mapping(target = "skills", ignore = true)
    Instructor toEntity(InstructorDTO request);

    @Override
    @Mapping(target = "userId", source = "user.id")
    @Mapping(target = "email", source = "user.email")
    @Mapping(target = "firstName", source = "user.firstName")
    @Mapping(target = "lastName", source = "user.lastName")
    @Mapping(target = "userCode", ignore = true)
    @Mapping(target = "traineeCode", ignore = true)
    @Mapping(target = "phone", source = "user.phone")
    @Mapping(target = "dateOfBirth", source = "user.dateOfBirth")
    @Mapping(target = "gender", source = "user.gender")
    @Mapping(target = "address", source = "user.address")
    @Mapping(target = "status", source = "user.status")
    @Mapping(target = "invitationEmailStatus", source = "user.invitationEmailStatus")
    @Mapping(target = "departmentIds", expression = "java(mapDepartmentIds(instructor.getUser()))")
    @Mapping(target = "departmentNames", expression = "java(mapDepartmentNames(instructor.getUser()))")
    @Mapping(target = "roleIds", expression = "java(mapRoleIds(instructor.getUser()))")
    @Mapping(target = "skillIds", expression = "java(mapSkillIds(instructor.getUser()))")
    @Mapping(target = "skillNames", expression = "java(mapSkillNames(instructor.getUser()))")
    @Mapping(target = "skills", ignore = true)
    @Mapping(target = "userType", constant = "INSTRUCTOR")
    InstructorDTO toResponse(Instructor instructor);

    @Override
    @Mapping(target = "user", ignore = true)
    @Mapping(target = "skills", ignore = true)
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    void update(@MappingTarget Instructor instructor, InstructorDTO dto);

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
