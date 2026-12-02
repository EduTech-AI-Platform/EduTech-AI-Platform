package fa.training.userservice.usermanagement.rbac.user;

import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.mapper.BaseMapperConfig;
import fa.training.userservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.userservice.usermanagement.department.Department;
import fa.training.userservice.usermanagement.rbac.role.Role;
import fa.training.userservice.usermanagement.rbac.skill.Skill;

import fa.training.userservice.usermanagement.rbac.instructor.Instructor;
import fa.training.userservice.usermanagement.rbac.trainee.Trainee;
import fa.training.userservice.usermanagement.rbac.staff.Staff;
import org.mapstruct.*;

import java.util.List;
import java.util.Set;
import java.util.HashSet;
import java.util.stream.Collectors;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class, imports = Trainee.class)
public interface UserMapper extends BaseCrudMapper<User, UserDTO> {

    @ObjectFactory
    default User createUser(UserDTO request) {
        UserType primary = UserType.STAFF;
        if (request != null) {
            if (request.getUserType() != null) {
                primary = request.getUserType();
            } else if (request.getUserTypes() != null && !request.getUserTypes().isEmpty()) {
                if (request.getUserTypes().contains(UserType.INSTRUCTOR)) primary = UserType.INSTRUCTOR;
                else if (request.getUserTypes().contains(UserType.TRAINEE)) primary = UserType.TRAINEE;
                else primary = UserType.STAFF;
            }
        }
        return switch (primary) {
            case TRAINEE -> new Trainee();
            case INSTRUCTOR -> new Instructor();
            case STAFF -> new Staff();
        };
    }

    @Override
    @IgnoreAuditFields
    @Mapping(target = "passwordHash", ignore = true)
    @Mapping(target = "userType", ignore = true)
    @Mapping(target = "userTypes", ignore = true)
    @Mapping(target = "department", ignore = true)
    @Mapping(target = "departments", ignore = true)
    @Mapping(target = "roleAssignments", ignore = true)
    @Mapping(target = "importedRoles", ignore = true)
    @Mapping(target = "skills", ignore = true)
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "isActive", ignore = true)
    @Mapping(target = "passwordChangeRequired", ignore = true)
    @Mapping(target = "temporaryPasswordExpiresAt", ignore = true)
    @Mapping(target = "accountSetupCompletedAt", ignore = true)
    @Mapping(target = "invitationEmailStatus", ignore = true)
    @Mapping(target = "invitationEmailAttempts", ignore = true)
    @Mapping(target = "invitationEmailLastError", ignore = true)
    @Mapping(target = "invitationEmailUpdatedAt", ignore = true)
    @Mapping(target = "userCode", source = "traineeCode")
    User toEntity(UserDTO request);

    @Override
    @Mapping(target = "departmentId", expression = "java(user.getDepartmentId())")
    @Mapping(target = "departmentIds", expression = "java(mapDepartmentIds(user))")
    @Mapping(target = "departmentNames", expression = "java(mapDepartmentNames(user))")
    @Mapping(target = "roleIds", expression = "java(mapRoleIds(user))")
    @Mapping(target = "roles", expression = "java(mapRoles(user))")
    @Mapping(target = "skillIds", expression = "java(mapSkillIds(user))")
    @Mapping(target = "skillNames", expression = "java(mapSkillNames(user))")
    @Mapping(target = "levelId", source = "level.id")
    @Mapping(target = "levelCode", source = "level.code")
    @Mapping(target = "levelName", source = "level.name")
    @Mapping(target = "skills", ignore = true)
    @Mapping(target = "password", ignore = true)
    @Mapping(target = "userType", expression = "java(mapUserType(user))")
    @Mapping(target = "userTypes", expression = "java(mapUserTypes(user))")
    @Mapping(target = "traineeCode", expression = "java(user instanceof Trainee ? user.getUserCode() : null)")
    UserDTO toResponse(User user);

    default UserType mapUserType(User user) {
        if (user instanceof Trainee) {
            return UserType.TRAINEE;
        }
        if (user instanceof Instructor) {
            return UserType.INSTRUCTOR;
        }
        if (user instanceof Staff) {
            return UserType.STAFF;
        }
        return user.getUserType() != null ? user.getUserType() : UserType.STAFF;
    }

    default Set<UserType> mapUserTypes(User user) {
        UserType type = mapUserType(user);
        return new HashSet<>(Set.of(type));
    }

    @Override
    @Mapping(target = "passwordHash", ignore = true)
    @Mapping(target = "userType", ignore = true)
    @Mapping(target = "userTypes", ignore = true)
    @Mapping(target = "department", ignore = true)
    @Mapping(target = "departments", ignore = true)
    @Mapping(target = "roleAssignments", ignore = true)
    @Mapping(target = "importedRoles", ignore = true)
    @Mapping(target = "skills", ignore = true)
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "isActive", ignore = true)
    @Mapping(target = "passwordChangeRequired", ignore = true)
    @Mapping(target = "temporaryPasswordExpiresAt", ignore = true)
    @Mapping(target = "accountSetupCompletedAt", ignore = true)
    @Mapping(target = "invitationEmailStatus", ignore = true)
    @Mapping(target = "invitationEmailAttempts", ignore = true)
    @Mapping(target = "invitationEmailLastError", ignore = true)
    @Mapping(target = "invitationEmailUpdatedAt", ignore = true)
    @Mapping(target = "userCode", source = "traineeCode")
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    void update(@MappingTarget User user, UserDTO dto);

    default List<Long> mapDepartmentIds(User user) {
        return user.getAllDepartments().stream()
                .map(Department::getId)
                .collect(Collectors.toList());
    }

    default List<String> mapDepartmentNames(User user) {
        return user.getAllDepartments().stream()
                .map(Department::getName)
                .collect(Collectors.toList());
    }

    default Set<Long> mapRoleIds(User user) {
        if (user.getRoles() == null) {
            return null;
        }

        return user.getRoles()
                .stream()
                .map(Role::getId)
                .collect(Collectors.toSet());
    }

    default Set<Long> mapSkillIds(User user) {
        if (user.getSkills() == null) {
            return null;
        }

        return user.getSkills()
                .stream()
                .map(Skill::getId)
                .collect(Collectors.toSet());
    }

    default List<UserRoleDTO> mapRoles(User user) {
        if (user.getRoles() == null) {
            return List.of();
        }
        return user.getRoles().stream()
                .filter(role -> role.getId() != null)
                .sorted(java.util.Comparator.comparing(
                        Role::getName,
                        java.util.Comparator.nullsLast(String::compareToIgnoreCase)))
                .map(role -> UserRoleDTO.builder()
                        .id(role.getId())
                        .name(role.getName())
                        .build())
                .toList();
    }

    default List<String> mapSkillNames(User user) {
        if (user.getSkills() == null) {
            return null;
        }

        return user.getSkills()
                .stream()
                .map(Skill::getName)
                .sorted()
                .collect(Collectors.toList());
    }


    @AfterMapping
    default void mapSubtypeFields(User user, @MappingTarget UserDTO dto) {
        if (user instanceof Trainee trainee) {
            dto.setAccount(trainee.getAccount());
            dto.setPersonalEmail(trainee.getPersonalEmail());
            dto.setNationalId(trainee.getNationalId());
            dto.setEmployeeId(trainee.getEmployeeId());
            dto.setCurrentClass(trainee.getCurrentClass());
            dto.setMajor(trainee.getMajor());
            dto.setFaculty(trainee.getFaculty());
            dto.setUniversity(trainee.getUniversity());
            dto.setGpa(trainee.getGpa());
            dto.setGraduationDate(trainee.getGraduationDate());
            dto.setLanguage(trainee.getLanguage());
            dto.setCardId(trainee.getCardId());
            dto.setGitlabUsername(trainee.getGitlabUsername());
            dto.setNote(trainee.getNote());
            dto.setAcademicStatus(trainee.getAcademicStatus());
            dto.setEnrollmentDate(trainee.getEnrollmentDate());
        }
        if (user instanceof Instructor instructor) {
            dto.setSpecialization(instructor.getSpecialization());
            dto.setDegree(instructor.getDegree());
            dto.setExperienceYears(instructor.getExperienceYears());
            dto.setContractType(instructor.getContractType());
            dto.setBio(instructor.getBio());
        }
    }

    @AfterMapping
    default void applySubtypeFields(UserDTO dto, @MappingTarget User user) {
        if (user instanceof Trainee trainee) {
            if (dto.getAccount() != null) trainee.setAccount(dto.getAccount());
            if (dto.getPersonalEmail() != null) trainee.setPersonalEmail(dto.getPersonalEmail());
            if (dto.getNationalId() != null) trainee.setNationalId(dto.getNationalId());
            if (dto.getEmployeeId() != null) trainee.setEmployeeId(dto.getEmployeeId());
            if (dto.getCurrentClass() != null) trainee.setCurrentClass(dto.getCurrentClass());
            if (dto.getMajor() != null) trainee.setMajor(dto.getMajor());
            if (dto.getFaculty() != null) trainee.setFaculty(dto.getFaculty());
            if (dto.getUniversity() != null) trainee.setUniversity(dto.getUniversity());
            if (dto.getGpa() != null) trainee.setGpa(dto.getGpa());
            if (dto.getGraduationDate() != null) trainee.setGraduationDate(dto.getGraduationDate());
            if (dto.getLanguage() != null) trainee.setLanguage(dto.getLanguage());
            if (dto.getCardId() != null) trainee.setCardId(dto.getCardId());
            if (dto.getGitlabUsername() != null) trainee.setGitlabUsername(dto.getGitlabUsername());
            if (dto.getNote() != null) trainee.setNote(dto.getNote());
            if (dto.getAcademicStatus() != null) {
                trainee.setAcademicStatus(dto.getAcademicStatus());
            }
            if (dto.getEnrollmentDate() != null) trainee.setEnrollmentDate(dto.getEnrollmentDate());
        }
        if (user instanceof Instructor instructor) {
            if (dto.getSpecialization() != null) instructor.setSpecialization(dto.getSpecialization());
            if (dto.getDegree() != null) instructor.setDegree(dto.getDegree());
            if (dto.getExperienceYears() != null) instructor.setExperienceYears(dto.getExperienceYears());
            if (dto.getContractType() != null) instructor.setContractType(dto.getContractType());
            if (dto.getBio() != null) instructor.setBio(dto.getBio());
        }
    }
}
