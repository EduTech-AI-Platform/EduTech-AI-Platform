package fa.training.userservice.usermanagement.rbac.instructor;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.service.BaseCrudServiceImpl;
import fa.training.userservice.base.crud.validation.ValidationContext;
import fa.training.userservice.usermanagement.department.Department;
import fa.training.userservice.usermanagement.department.DepartmentRepository;
import fa.training.userservice.usermanagement.notification.InvitationEmailStatus;
import fa.training.userservice.usermanagement.notification.UserAccountCreatedEvent;
import fa.training.userservice.usermanagement.rbac.assignment.ScopeType;
import fa.training.userservice.usermanagement.rbac.trainee.TraineeRepository;
import fa.training.userservice.usermanagement.rbac.role.RoleRepository;
import fa.training.userservice.usermanagement.rbac.skill.Skill;
import fa.training.userservice.usermanagement.rbac.skill.SkillRepository;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import fa.training.userservice.usermanagement.rbac.user.UserStatus;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.context.ApplicationEventPublisher;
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

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class InstructorServiceImpl
        extends BaseCrudServiceImpl<Instructor, Long, InstructorDTO, InstructorFilter>
        implements InstructorService {

    private static final String INSTRUCTOR_ROLE = "INSTRUCTOR";

    InstructorMapper instructorMapper;
    InstructorRepository instructorRepository;
    TraineeRepository traineeRepository;
    UserRepository userRepository;
    RoleRepository roleRepository;
    DepartmentRepository departmentRepository;
    SkillRepository skillRepository;
    PasswordEncoder passwordEncoder;
    ApplicationEventPublisher eventPublisher;

    @Override
    protected BaseCrudRepository<Instructor, Long> getRepository() {
        return instructorRepository;
    }

    @Override
    protected BaseCrudMapper<Instructor, InstructorDTO> getMapper() {
        return instructorMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{
                "specialization",
                "degree",
                "contractType",
                "bio",
                "user.email",
                "user.firstName",
                "user.lastName",
                "user.phone"
        };
    }

    @Override
    protected void beforeCreate(Instructor instructor, InstructorDTO request, ValidationContext ctx) {
        User user = resolveOrCreateUser(request, ctx);
        if (user == null) {
            return;
        }

        request.setInstructorCode(null);

        if (instructorRepository.existsByUserId(user.getId())) {
            ctx.add("email", "User already has an Instructor profile");
        }

        instructor.setInstructorCode(null);

        instructor.setUser(user);
        applyDepartments(user, request, ctx);
        if (request.getSkillIds() != null && !request.getSkillIds().isEmpty()) {
            validateSkills(request.getSkillIds(), ctx);
            user.setSkills(getSkills(request.getSkillIds()));
        }
        ensureInstructorRole(user);
        userRepository.save(user);
    }

    @Override
    protected void afterCreate(Instructor instructor, InstructorDTO request) {
        User user = instructor.getUser();
        if (user != null && user.getStatus() == UserStatus.INVITED) {
            eventPublisher.publishEvent(new UserAccountCreatedEvent(
                    user.getId(),
                    user.getEmail(),
                    user.getFullName()
            ));
        }
    }

    @Override
    protected void beforeUpdate(Instructor instructor, InstructorDTO request, ValidationContext ctx) {
        request.setInstructorCode(null);
        instructor.setInstructorCode(null);

        User user = instructor.getUser();
        if (user == null) {
            return;
        }
        applyCommonUserUpdates(user, request, ctx);
        userRepository.save(user);
    }

    @Override
    protected void beforeDelete(Instructor instructor) {
        User user = instructor.getUser();
        if (user != null && !traineeRepository.existsByUserId(user.getId())) {
            removeInstructorRole(user);
        }
    }

    private User resolveOrCreateUser(InstructorDTO request, ValidationContext ctx) {
        if (request.getUserId() != null) {
            Optional<User> user = userRepository.findById(request.getUserId());
            if (user.isEmpty()) {
                ctx.add("userId", "User not found");
                return null;
            }
            return user.get();
        }

        String email = request.getEmail();
        if (email == null || email.isBlank()) {
            ctx.add("email", "Email is required");
            return null;
        }

        Optional<User> existing = userRepository.findByEmail(email.trim());
        if (existing.isPresent()) {
            return existing.get();
        }

        validateUserCodeUnique(request.getUserCode(), null, ctx);

        User user = new User();
        user.setEmail(email.trim());
        user.setFirstName(request.getFirstName());
        user.setLastName(request.getLastName());
        user.setUserCode(request.getUserCode());
        user.setPhone(request.getPhone());
        user.setDateOfBirth(request.getDateOfBirth());
        user.setGender(request.getGender());
        user.setAddress(request.getAddress());

        if (request.getPassword() != null && !request.getPassword().isBlank()) {
            user.setPasswordHash(passwordEncoder.encode(request.getPassword()));
            fa.training.userservice.usermanagement.account.UserAccountStateRules.apply(user, UserStatus.ACTIVE);
            user.setAccountSetupCompletedAt(java.time.Instant.now());
            user.setInvitationEmailStatus(InvitationEmailStatus.NOT_SENT);
        } else {
            user.setPasswordHash(passwordEncoder.encode(UUID.randomUUID().toString()));
            fa.training.userservice.usermanagement.account.UserAccountStateRules.apply(user, UserStatus.INVITED);
            user.setInvitationEmailStatus(InvitationEmailStatus.QUEUED);
            user.setInvitationEmailAttempts(0);
        }

        return userRepository.save(user);
    }

    private void applyCommonUserUpdates(User user, InstructorDTO request, ValidationContext ctx) {
        if (request.getStatus() != null && request.getStatus() != user.getStatus()) {
            ctx.add("status", "Use the User Management account state actions to change account status");
        }
        if (request.getEmail() != null) {
            validateEmailUnique(request.getEmail(), user.getId(), ctx);
            user.setEmail(request.getEmail());
        }
        if (request.getUserCode() != null) {
            validateUserCodeUnique(request.getUserCode(), user.getId(), ctx);
            user.setUserCode(request.getUserCode());
        }
        if (request.getFirstName() != null) {
            user.setFirstName(request.getFirstName());
        }
        if (request.getLastName() != null) {
            user.setLastName(request.getLastName());
        }
        if (request.getPhone() != null) {
            user.setPhone(request.getPhone());
        }
        if (request.getDateOfBirth() != null) {
            user.setDateOfBirth(request.getDateOfBirth());
        }
        if (request.getGender() != null) {
            user.setGender(request.getGender());
        }
        if (request.getAddress() != null) {
            user.setAddress(request.getAddress());
        }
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

    private void applyDepartments(User user, InstructorDTO request, ValidationContext ctx) {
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
        if (existing.isPresent() && (currentUserId == null || !existing.get().getId().equals(currentUserId))) {
            ctx.add("email", "Email is already in use");
        }
    }

    private void validateUserCodeUnique(String userCode, Long currentUserId, ValidationContext ctx) {
        if (userCode == null || userCode.isBlank()) {
            return;
        }
        Optional<User> existing = userRepository.findByUserCode(userCode.trim());
        if (existing.isPresent() && (currentUserId == null || !existing.get().getId().equals(currentUserId))) {
            ctx.add("userCode", "User code is already in use");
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

    private Set<Skill> getSkills(Set<Long> skillIds) {
        return new HashSet<>(skillRepository.findAllById(skillIds));
    }

    private void ensureInstructorRole(User user) {
        roleRepository.findByName(INSTRUCTOR_ROLE).ifPresent(user::addRole);
    }

    private void removeInstructorRole(User user) {
        if (user == null || user.getRoleAssignments() == null) {
            return;
        }
        user.getRoleAssignments().removeIf(assignment ->
                assignment.getRole() != null
                        && INSTRUCTOR_ROLE.equals(assignment.getRole().getName())
                        && assignment.getScopeType() == ScopeType.GLOBAL);
        userRepository.save(user);
    }

    private void validateInstructorCodeUnique(String instructorCode, Long currentInstructorId, ValidationContext ctx) {
        if (instructorCode == null || instructorCode.isBlank()) {
            return;
        }
        Optional<Instructor> existing = instructorRepository.findByInstructorCode(instructorCode.trim());
        if (existing.isPresent() && (currentInstructorId == null || !existing.get().getId().equals(currentInstructorId))) {
            ctx.add("instructorCode", "Instructor code is already in use");
        }
    }
}
