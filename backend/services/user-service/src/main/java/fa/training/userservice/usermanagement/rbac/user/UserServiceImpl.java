package fa.training.userservice.usermanagement.rbac.user;
import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.service.BaseCrudServiceImpl;
import fa.training.userservice.base.crud.validation.ValidationContext;
import fa.training.userservice.usermanagement.account.TemporaryPasswordService;
import fa.training.userservice.usermanagement.notification.InvitationEmailStatus;
import fa.training.userservice.usermanagement.notification.UserInvitationEmailQueueService;
import fa.training.userservice.usermanagement.department.Department;
import fa.training.userservice.usermanagement.department.DepartmentRepository;
import fa.training.userservice.usermanagement.rbac.authorization.PermissionAuthorizationService;
import fa.training.userservice.usermanagement.rbac.role.Role;
import fa.training.userservice.usermanagement.rbac.role.RoleRepository;
import fa.training.userservice.usermanagement.rbac.skill.Skill;
import fa.training.userservice.usermanagement.rbac.skill.SkillRepository;
import fa.training.userservice.usermanagement.rbac.level.Level;
import fa.training.userservice.usermanagement.rbac.level.LevelRepository;
import fa.training.userservice.usermanagement.rbac.instructor.Instructor;
import fa.training.userservice.usermanagement.rbac.staff.Staff;
import fa.training.userservice.usermanagement.rbac.trainee.Trainee;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import fa.training.userservice.system.auth.bruteforce.LoginAttemptService;
@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class UserServiceImpl
        extends BaseCrudServiceImpl<User, Long, UserDTO, UserFilter>
        implements UserService {
    @Override
    @Transactional(readOnly = true)
    public boolean emailExists(String email) {
        return email != null && !email.isBlank() && userRepository.existsByEmailIgnoreCase(email.trim());
    }
    @Override
    @Transactional(readOnly = true)
    public boolean userCodeExists(String userCode) {
        return userCode != null && !userCode.isBlank() && userRepository.existsByUserCodeIgnoreCase(userCode.trim());
    }
    UserMapper userMapper;
    UserRepository userRepository;
    RoleRepository roleRepository;
    DepartmentRepository departmentRepository;
    SkillRepository skillRepository;
    PermissionAuthorizationService authorizationService;
    PasswordEncoder passwordEncoder;
    LoginAttemptService loginAttemptService;
    UserInvitationEmailQueueService invitationQueue;
    LevelRepository levelRepository;
    jakarta.persistence.EntityManager entityManager;
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    @lombok.experimental.NonFinal
    TemporaryPasswordService temporaryPasswordService;
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    @lombok.experimental.NonFinal
    fa.training.userservice.usermanagement.abuse.service.RateLimitStorage rateLimitStorage;
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    @lombok.experimental.NonFinal
    fa.training.userservice.base.notification.service.NotificationService notificationService;
    @Override
    @org.springframework.transaction.annotation.Transactional
    public void unlockUser(Long userId) {
        User user = userRepository.lockForSessionChange(userId)
                .orElseThrow(() -> new fa.training.userservice.exception.ResourceNotFoundException("User not found"));
        authorizationService.assertEntityScope("USER_UPDATE", user);
        loginAttemptService.unlockUser(userId);
        if (rateLimitStorage != null) {
            rateLimitStorage.unblock("user:" + userId);
        }
        if (notificationService != null) {
            notificationService.markSecurityAlertsUnblocked(userId, "user:" + userId);
        }
    }
    @Override
    public void resendInvitation(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new fa.training.userservice.exception.ResourceNotFoundException("User not found with id: " + userId));
        authorizationService.assertEntityScope("USER_UPDATE", user);
        if (!fa.training.userservice.usermanagement.account.UserAccountStateRules.canCompleteSetup(user)) {
            throw new fa.training.userservice.exception.BadRequestException("Only invited accounts can receive setup invitations");
        }
        invitationQueue.resend(userId);
    }
    @Override
    protected BaseCrudRepository<User, Long> getRepository() {
        return userRepository;
    }
    @Override
    protected BaseCrudMapper<User, UserDTO> getMapper() {
        return userMapper;
    }
    @Override
    protected String[] searchableFields() {
        return new String[]{
                "email",
                "firstName",
                "lastName",
                "phone"
        };
    }
    @Override
    protected void beforeCreate(User user, UserDTO request, ValidationContext ctx) {
        applyUserType(user, request, ctx);
        validateEmailUnique(request.getEmail(), null, ctx);
        if (user.getUserType() == UserType.TRAINEE) {
            validateUserCodeUnique(request.getUserCode(), null, ctx);
        } else {
            user.setUserCode(null);
        }
        validateSkills(request.getSkillIds(), ctx);
        applyLevel(user, request, ctx);
        if (request.getRoleIds() != null && !request.getRoleIds().isEmpty()) {
            validateRoles(request.getRoleIds(), ctx);
            authorizationService.assertGlobalScope("USER_ASSIGN_ROLE");
            user.setRoles(getRoles(request.getRoleIds()));
        }
        applyDepartments(user, request, ctx);
        if (temporaryPasswordService != null && user.getDateOfBirth() != null) {
            temporaryPasswordService.initialize(user);
        } else {
            user.setPasswordHash(passwordEncoder.encode(UUID.randomUUID().toString()));
        }
        fa.training.userservice.usermanagement.account.UserAccountStateRules.apply(user, UserStatus.INVITED);
        user.setAccountSetupCompletedAt(null);
        user.setInvitationEmailStatus(InvitationEmailStatus.QUEUED);
        user.setInvitationEmailAttempts(0);
        if (request.getSkillIds() != null && !request.getSkillIds().isEmpty()) {
            Set<Skill> skills = getSkills(request.getSkillIds());
            user.setSkills(skills);
        }
    }
    @Override
    protected void afterCreate(User user, UserDTO request) {
        if (user.getId() != null && user.getUserTypes() != null) {
            syncSubtypeTables(user.getId(), user.getUserTypes(), request);
        }
        invitationQueue.enqueue(user, null);
    }
    @Override
    @Transactional(readOnly = true)
    public UserDTO getById(Long id) {
        UserDTO dto = super.getById(id);
        if (dto != null) {
            enrichSubtypeFields(dto, id);
        }
        return dto;
    }
    private void enrichSubtypeFields(UserDTO dto, Long userId) {
        if (dto.getUserType() == UserType.TRAINEE || (dto.getUserTypes() != null && dto.getUserTypes().contains(UserType.TRAINEE))) {
            try {
                Object result = entityManager.createNativeQuery(
                        "SELECT current_class, major, faculty, university, gpa, graduation_date, academic_status, enrollment_date, personal_email, national_id, gitlab_username FROM trainees WHERE id = :id")
                        .setParameter("id", userId).getSingleResult();
                if (result instanceof Object[] row) {
                    if (dto.getCurrentClass() == null) dto.setCurrentClass((String) row[0]);
                    if (dto.getMajor() == null) dto.setMajor((String) row[1]);
                    if (dto.getFaculty() == null) dto.setFaculty((String) row[2]);
                    if (dto.getUniversity() == null) dto.setUniversity((String) row[3]);
                    if (dto.getGpa() == null && row[4] != null) dto.setGpa(((Number) row[4]).doubleValue());
                    if (dto.getGraduationDate() == null) dto.setGraduationDate((String) row[5]);
                    if (dto.getAcademicStatus() == null && row[6] != null) {
                        try {
                            dto.setAcademicStatus(fa.training.userservice.usermanagement.rbac.trainee.AcademicStatus.valueOf((String) row[6]));
                        } catch (Exception ignored) {}
                    }
                    if (dto.getEnrollmentDate() == null && row[7] != null) {
                        dto.setEnrollmentDate(row[7] instanceof java.sql.Date d ? d.toLocalDate() : (java.time.LocalDate) row[7]);
                    }
                    if (dto.getPersonalEmail() == null) dto.setPersonalEmail((String) row[8]);
                    if (dto.getNationalId() == null) dto.setNationalId((String) row[9]);
                    if (dto.getGitlabUsername() == null) dto.setGitlabUsername((String) row[10]);
                }
            } catch (Exception ignored) {}
        }
        if (dto.getUserType() == UserType.INSTRUCTOR || (dto.getUserTypes() != null && dto.getUserTypes().contains(UserType.INSTRUCTOR))) {
            try {
                Object result = entityManager.createNativeQuery(
                        "SELECT specialization, degree, experience_years, contract_type, bio FROM instructors WHERE id = :id")
                        .setParameter("id", userId).getSingleResult();
                if (result instanceof Object[] row) {
                    if (dto.getSpecialization() == null) dto.setSpecialization((String) row[0]);
                    if (dto.getDegree() == null) dto.setDegree((String) row[1]);
                    if (dto.getExperienceYears() == null && row[2] != null) dto.setExperienceYears(((Number) row[2]).intValue());
                    if (dto.getContractType() == null) dto.setContractType((String) row[3]);
                    if (dto.getBio() == null) dto.setBio((String) row[4]);
                }
            } catch (Exception ignored) {}
        }
    }
    @Override
    protected void beforeUpdate(User user, UserDTO request, ValidationContext ctx) {
        applyUserTypeUpdate(user, request, ctx);
        if (request.getEmail() != null) {
            validateEmailUnique(request.getEmail(), user.getId(), ctx);
        }
        if (user.getUserType() == UserType.TRAINEE && request.getUserCode() != null) {
            validateUserCodeUnique(request.getUserCode(), user.getId(), ctx);
        } else if (user.getUserType() != UserType.TRAINEE) {
            user.setUserCode(null);
        }
        if (request.getRoleIds() != null) {
            validateRoles(request.getRoleIds(), ctx);
            authorizationService.assertGlobalScope("USER_ASSIGN_ROLE");
            user.setRoles(getRoles(request.getRoleIds()));
        }
        applyLevel(user, request, ctx);
        if (request.getPassword() != null && !request.getPassword().isBlank()) {
            user.setPasswordHash(passwordEncoder.encode(request.getPassword()));
        }
        applyDepartments(user, request, ctx);
        if (request.getSkillIds() != null) {
            validateSkills(request.getSkillIds(), ctx);
            Set<Skill> skills = getSkills(request.getSkillIds());
            user.getSkills().clear();
            user.getSkills().addAll(skills);
        }
    }
    private void applyUserType(User user, UserDTO request, ValidationContext ctx) {
        if (request.getUserTypes() != null && request.getUserTypes().size() > 1) {
            ctx.add("userTypes", "A user can only have one user type");
            return;
        }
        UserType type = resolvePrimaryType(resolveUserTypes(request));
        user.setUserType(type);
        user.setUserTypes(new HashSet<>(Set.of(type)));
    }
    private void applyUserTypeUpdate(User user, UserDTO request, ValidationContext ctx) {
        UserType currentType = user.getUserType() != null
                ? user.getUserType()
                : resolvePrimaryType(user.getUserTypes());
        if (request.getUserTypes() != null && request.getUserTypes().size() > 1) {
            ctx.add("userTypes", "A user can only have one user type");
            return;
        }
        UserType requestedType = request.getUserType() != null
                ? request.getUserType()
                : (request.getUserTypes() != null && !request.getUserTypes().isEmpty()
                        ? request.getUserTypes().iterator().next()
                        : null);
        if (requestedType != null && requestedType != currentType) {
            ctx.add("userType", "User type cannot be changed after creation");
            return;
        }
        Set<UserType> lockedTypes = new HashSet<>(Set.of(currentType));
        user.setUserType(currentType);
        user.setUserTypes(lockedTypes);
        if (user.getId() != null) {
            syncSubtypeTables(user.getId(), lockedTypes, request);
        }
    }
    private Set<UserType> resolveUserTypes(UserDTO request) {
        if (request.getUserType() != null) {
            return new HashSet<>(Set.of(request.getUserType()));
        }
        if (request.getUserTypes() != null && !request.getUserTypes().isEmpty()) {
            return new HashSet<>(request.getUserTypes());
        }
        return new HashSet<>(Set.of(UserType.STAFF));
    }
    private UserType resolvePrimaryType(Set<UserType> types) {
        if (types == null || types.isEmpty()) return UserType.STAFF;
        if (types.contains(UserType.INSTRUCTOR)) return UserType.INSTRUCTOR;
        if (types.contains(UserType.TRAINEE)) return UserType.TRAINEE;
        return UserType.STAFF;
    }
    private void syncSubtypeTables(Long userId, Set<UserType> types, UserDTO request) {
        Set<UserType> safeTypes = types != null ? types : Set.of();
        // 1. Staff table
        if (safeTypes.contains(UserType.STAFF)) {
            entityManager.createNativeQuery("INSERT INTO staff (id) SELECT :id WHERE NOT EXISTS (SELECT 1 FROM staff WHERE id = :id)")
                    .setParameter("id", userId).executeUpdate();
        } else {
            entityManager.createNativeQuery("DELETE FROM staff WHERE id = :id")
                    .setParameter("id", userId).executeUpdate();
        }
        // 2. Trainees table
        if (safeTypes.contains(UserType.TRAINEE)) {
            entityManager.createNativeQuery("INSERT INTO trainees (id) SELECT :id WHERE NOT EXISTS (SELECT 1 FROM trainees WHERE id = :id)")
                    .setParameter("id", userId).executeUpdate();
            if (request != null) {
                entityManager.createNativeQuery("""
                    UPDATE trainees SET
                        current_class = COALESCE(:currentClass, current_class),
                        major = COALESCE(:major, major),
                        faculty = COALESCE(:faculty, faculty),
                        university = COALESCE(:university, university),
                        gpa = COALESCE(:gpa, gpa),
                        graduation_date = COALESCE(:graduationDate, graduation_date),
                        academic_status = COALESCE(:academicStatus, academic_status),
                        enrollment_date = COALESCE(:enrollmentDate, enrollment_date),
                        personal_email = COALESCE(:personalEmail, personal_email),
                        national_id = COALESCE(:nationalId, national_id),
                        gitlab_username = COALESCE(:gitlabUsername, gitlab_username)
                    WHERE id = :id
                    """)
                        .setParameter("id", userId)
                        .setParameter("currentClass", request.getCurrentClass())
                        .setParameter("major", request.getMajor())
                        .setParameter("faculty", request.getFaculty())
                        .setParameter("university", request.getUniversity())
                        .setParameter("gpa", request.getGpa())
                        .setParameter("graduationDate", request.getGraduationDate())
                        .setParameter("academicStatus", request.getAcademicStatus() != null ? request.getAcademicStatus().name() : null)
                        .setParameter("enrollmentDate", request.getEnrollmentDate())
                        .setParameter("personalEmail", request.getPersonalEmail())
                        .setParameter("nationalId", request.getNationalId())
                        .setParameter("gitlabUsername", request.getGitlabUsername())
                        .executeUpdate();
            }
        } else {
            entityManager.createNativeQuery("DELETE FROM trainees WHERE id = :id")
                    .setParameter("id", userId).executeUpdate();
        }
        // 3. Instructors table
        if (safeTypes.contains(UserType.INSTRUCTOR)) {
            entityManager.createNativeQuery("INSERT INTO instructors (id) SELECT :id WHERE NOT EXISTS (SELECT 1 FROM instructors WHERE id = :id)")
                    .setParameter("id", userId).executeUpdate();
            if (request != null) {
                entityManager.createNativeQuery("""
                    UPDATE instructors SET
                        specialization = COALESCE(:specialization, specialization),
                        degree = COALESCE(:degree, degree),
                        experience_years = COALESCE(:experienceYears, experience_years),
                        contract_type = COALESCE(:contractType, contract_type),
                        bio = COALESCE(:bio, bio)
                    WHERE id = :id
                    """)
                        .setParameter("id", userId)
                        .setParameter("specialization", request.getSpecialization())
                        .setParameter("degree", request.getDegree())
                        .setParameter("experienceYears", request.getExperienceYears())
                        .setParameter("contractType", request.getContractType())
                        .setParameter("bio", request.getBio())
                        .executeUpdate();
            }
        } else {
            entityManager.createNativeQuery("DELETE FROM instructors WHERE id = :id")
                    .setParameter("id", userId).executeUpdate();
        }
    }
    private void applyLevel(User user, UserDTO request, ValidationContext ctx) {
        if (request.getLevelId() == null) return;
        Level level = levelRepository.findById(request.getLevelId()).orElse(null);
        if (level == null) {
            ctx.add("levelId", "Level does not exist");
            return;
        }
        user.setLevel(level);
    }
    private void applyDepartments(User user, UserDTO request, ValidationContext ctx) {
        List<Long> requestedIds = request.getDepartmentIds();
        if (requestedIds == null && request.getDepartmentId() != null) {
            requestedIds = List.of(request.getDepartmentId());
        }
        if (requestedIds == null) {
            return;
        }
        List<Long> ids = requestedIds.stream().filter(Objects::nonNull).distinct().toList();
        Map<Long, Department> found = departmentRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(Department::getId, Function.identity()));
        if (found.size() != ids.size()) {
            ctx.add("departmentIds", "One or more departments do not exist");
            return;
        }
        user.assignDepartments(ids.stream().map(found::get).toList());
    }
    private void validateEmailUnique(String email, Long currentUserId, ValidationContext ctx) {
        Optional<User> existing = userRepository.findByEmail(email);
        if (existing.isPresent()
                && (currentUserId == null || !existing.get().getId().equals(currentUserId))) {
            ctx.add("email", "Email is already in use");
        }
    }
    private void validateUserCodeUnique(String userCode, Long currentUserId, ValidationContext ctx) {
        if (userCode == null || userCode.isBlank()) {
            return;
        }
        Optional<User> existing = userRepository.findByUserCode(userCode.trim());
        if (existing.isPresent()
                && (currentUserId == null || !existing.get().getId().equals(currentUserId))) {
            ctx.add("userCode", "User code is already in use");
        }
    }
    private void validateRoles(Set<Long> roleIds, ValidationContext ctx) {
        if (roleIds == null || roleIds.isEmpty()) {
            return;
        }
        long found = roleRepository.countByIdIn(roleIds);
        if (found != roleIds.size()) {
            ctx.add("roleIds", "One or more roles are invalid");
        }
    }
    private void validateSkills(Set<Long> skillIds, ValidationContext ctx) {
        if (skillIds == null || skillIds.isEmpty()) {
            return;
        }
        long found = skillRepository.countByIdIn(skillIds);
        if (found != skillIds.size()) {
            ctx.add("skillIds", "One or more skills are invalid");
        }
    }
    private Set<Role> getRoles(Set<Long> roleIds) {
        return new HashSet<>(roleRepository.findAllById(roleIds));
    }
    private Set<Skill> getSkills(Set<Long> skillIds) {
        return new HashSet<>(skillRepository.findAllById(skillIds));
    }
}