package fa.training.userservice.init;

import fa.training.userservice.usermanagement.department.DepartmentRepository;
import fa.training.userservice.usermanagement.rbac.assignment.ScopeType;
import fa.training.userservice.usermanagement.rbac.role.Role;
import fa.training.userservice.usermanagement.rbac.role.RoleRepository;
import fa.training.userservice.usermanagement.rbac.instructor.Instructor;
import fa.training.userservice.usermanagement.rbac.instructor.InstructorRepository;
import fa.training.userservice.usermanagement.rbac.trainee.AcademicStatus;
import fa.training.userservice.usermanagement.rbac.trainee.Trainee;
import fa.training.userservice.usermanagement.rbac.trainee.TraineeRepository;
import fa.training.userservice.usermanagement.rbac.staff.Staff;
import fa.training.userservice.usermanagement.rbac.level.Level;
import fa.training.userservice.usermanagement.rbac.level.LevelRepository;
import fa.training.userservice.usermanagement.rbac.user.Gender;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import fa.training.userservice.usermanagement.rbac.user.UserStatus;
import fa.training.userservice.usermanagement.rbac.user.UserType;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.function.Supplier;
import fa.training.userservice.usermanagement.account.UserAccountStateRules;
import java.time.Instant;

@Slf4j
@Order(3)
@Component
@RequiredArgsConstructor
public class UserDataInitializer implements CommandLineRunner {

    private static final String STUDENT_EMAIL = "student@example.com";
    private static final String TEACHER_EMAIL = "teacher@example.com";
    private static final String TRAINEE_EMAIL = "trainee@example.com";
    private static final String INSTRUCTOR_EMAIL = "instructor@example.com";
    private static final String MANAGER_EMAIL = "manager@example.com";
    private static final String LEGACY_JANE_EMAIL = "jane.smith@example.com";
    private static final String DEFAULT_PASSWORD = "password123";

    private final UserRepository userRepository;
    private final TraineeRepository traineeRepository;
    private final InstructorRepository instructorRepository;
    private final RoleRepository roleRepository;
    private final DepartmentRepository departmentRepository;
    private final LevelRepository levelRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.seed.admin.email:admin@example.com}")
    private String adminEmail;

    @Value("${app.seed.admin.password:password123}")
    private String adminPassword;

    @Value("${app.seed.admin.first-name:Admin}")
    private String adminFirstName;

    @Value("${app.seed.admin.last-name:User}")
    private String adminLastName;

    @Override
    @Transactional
    public void run(String... args) {
        Level fresherLevel = ensureLevel("LV_FRESHER", "Fresher", "Trainee", "Entry-level learner");
        Level juniorLevel = ensureLevel("LV_JUNIOR", "Junior", "Staff", "Junior level employee");
        Level seniorLevel = ensureLevel("LV_SENIOR", "Senior", "Staff", "Senior specialist / instructor");
        Level leadLevel = ensureLevel("LV_LEAD", "Lead", "Staff", "Team or program lead");

        Role adminRole = requiredRole("ADMIN");
        Role traineeRole = roleRepository.findByName("TRAINEE").orElse(null);
        Role studentRole = roleRepository.findByName("STUDENT").orElse(traineeRole);
        Role instructorRole = roleRepository.findByName("INSTRUCTOR").orElse(null);
        Role teacherRole = roleRepository.findByName("TEACHER").orElse(instructorRole);
        Role departmentManagerRole = requiredRole("DEPARTMENT_MANAGER");

        ensureUserWithRole(adminEmail, adminPassword, adminFirstName, adminLastName,
                adminRole, false, "0988888888", LocalDate.of(1990, 1, 1), Gender.MALE,
                "Hà Nội", leadLevel);
        ensureUserWithRole(STUDENT_EMAIL, DEFAULT_PASSWORD, "Nguyễn", "Văn An",
                studentRole, false, "0901234567", LocalDate.of(2002, 3, 16), Gender.MALE,
                "Cầu Giấy, Hà Nội", fresherLevel);
        ensureUserWithRole(TEACHER_EMAIL, DEFAULT_PASSWORD, "Trần", "Minh Anh",
                teacherRole, false, "0912345678", LocalDate.of(1988, 5, 20), Gender.FEMALE,
                "Hà Nội", seniorLevel);
        if (traineeRole != null) {
            ensureTraineeWithRole(TRAINEE_EMAIL, DEFAULT_PASSWORD, "Nguyễn", "Văn An", "TR-2026-001",
                    traineeRole, true, "0901234567", LocalDate.of(2002, 3, 16), Gender.MALE,
                    "Cầu Giấy, Hà Nội", "JAVA-FULLSTACK-01", "Software Engineering", 3.8,
                    AcademicStatus.STUDYING, "FPT University", LocalDate.of(2023, 9, 5), fresherLevel);
        }
        if (instructorRole != null) {
            ensureInstructorWithRole(INSTRUCTOR_EMAIL, DEFAULT_PASSWORD, "Trần", "Minh Anh",
                    instructorRole, true, "0912345678", LocalDate.of(1988, 5, 20), Gender.FEMALE,
                    "Hà Nội", "Java & Cloud Architecture", "Master of Computer Science", 8, "Full-time",
                    "Senior Software Architect and Lead Instructor at FPT Academy with over 8 years of enterprise Java and Spring Boot experience.", seniorLevel);
        }
        ensureUserWithRole(MANAGER_EMAIL, DEFAULT_PASSWORD, "Lê", "Phòng Ban",
                null, false, "0900000001", LocalDate.of(1992, 2, 2), Gender.OTHER,
                "Hà Nội", leadLevel);

        assignDepartment(STUDENT_EMAIL, "QUALITY");
        assignDepartment(TRAINEE_EMAIL, "QUALITY");
        assignDepartment(TEACHER_EMAIL, "ENGINEERING");
        assignDepartment(INSTRUCTOR_EMAIL, "ENGINEERING");
        assignDepartment(MANAGER_EMAIL, "TRAINING", departmentManagerRole);
        deactivateLegacyJaneAccount();
        log.info("Ensured seed users, levels, and scoped role assignments.");
    }

    private Level ensureLevel(String code, String name, String type, String description) {
        return levelRepository.findByCodeIgnoreCase(code).orElseGet(() -> {
            Level level = Level.builder()
                    .code(code)
                    .name(name)
                    .type(type)
                    .description(description)
                    .build();
            level.setIsActive(true);
            return levelRepository.save(level);
        });
    }

    private Role requiredRole(String name) {
        return roleRepository.findByName(name)
                .orElseThrow(() -> new IllegalStateException("Role " + name + " not found."));
    }

    private void ensureUserWithRole(
            String email,
            String rawPassword,
            String firstName,
            String lastName,
            Role role,
            boolean replaceExistingRoles,
            String phone,
            LocalDate dateOfBirth,
            Gender gender,
            String address,
            Level level
    ) {
        User user = findOrCreateUser(email, rawPassword, firstName, lastName,
                phone, dateOfBirth, gender, address, Staff::new);
        user.setUserCode(null);
        if (replaceExistingRoles) {
            user.clearRoleAssignments();
        }
        if (role != null) {
            user.addRole(role);
        }
        if (level != null && user.getLevel() == null) {
            user.setLevel(level);
        }
        userRepository.save(user);
    }

    private User findOrCreateUser(
            String email,
            String rawPassword,
            String firstName,
            String lastName,
            String phone,
            LocalDate dateOfBirth,
            Gender gender,
            String address
    ) {
        return findOrCreateUser(email, rawPassword, firstName, lastName,
                phone, dateOfBirth, gender, address, Staff::new);
    }

    private User findOrCreateUser(
            String email,
            String rawPassword,
            String firstName,
            String lastName,
            String phone,
            LocalDate dateOfBirth,
            Gender gender,
            String address,
            Supplier<? extends User> userFactory
    ) {
        User user = userRepository.findByEmail(email).orElseGet(userFactory);
        if (user.getId() == null) {
            user.setEmail(email);
            user.setPasswordHash(passwordEncoder.encode(rawPassword));
            user.setFirstName(firstName);
            user.setLastName(lastName);
            user.setPhone(phone);
            user.setDateOfBirth(dateOfBirth);
            user.setGender(gender);
            user.setAddress(address);
            UserAccountStateRules.apply(user, UserStatus.ACTIVE);
            user.setAccountSetupCompletedAt(Instant.now());
        } else {
            if (user.getPasswordHash() == null || user.getPasswordHash().isBlank()) {
                user.setPasswordHash(passwordEncoder.encode(rawPassword));
            }
            if (user.getFirstName() == null || user.getFirstName().isBlank()) user.setFirstName(firstName);
            if (user.getLastName() == null || user.getLastName().isBlank()) user.setLastName(lastName);
            if (user.getPhone() == null) user.setPhone(phone);
            if (user.getDateOfBirth() == null) user.setDateOfBirth(dateOfBirth);
            if (user.getGender() == null) user.setGender(gender);
            if (user.getAddress() == null) user.setAddress(address);
        }

        if (user.getUserType() == null) {
            user.setUserType(UserType.STAFF);
        }
        user.setUserTypes(new HashSet<>(Set.of(user.getUserType())));
        user.setIsActive(true);
        user.setStatus(UserStatus.ACTIVE);
        return user;
    }

    private void ensureTraineeWithRole(
            String email,
            String rawPassword,
            String firstName,
            String lastName,
            String traineeCode,
            Role role,
            boolean replaceExistingRoles,
            String phone,
            LocalDate dateOfBirth,
            Gender gender,
            String address,
            String currentClass,
            String major,
            Double gpa,
            AcademicStatus academicStatus,
            String university,
            LocalDate enrollmentDate,
            Level level
    ) {
        User user = findOrCreateUser(email, rawPassword, firstName, lastName,
                phone, dateOfBirth, gender, address, Trainee::new);
        user.setUserType(UserType.TRAINEE);
        user.setUserTypes(new HashSet<>(Set.of(UserType.TRAINEE)));
        if (replaceExistingRoles) {
            user.clearRoleAssignments();
        }
        if (role != null) {
            user.addRole(role);
        }
        if (level != null && user.getLevel() == null) {
            user.setLevel(level);
        }
        if (user instanceof Trainee traineeSubtype) {
            traineeSubtype.setTraineeCode(traineeCode);
        }
        userRepository.save(user);

        Trainee trainee = traineeRepository.findByUserId(user.getId()).orElseGet(() -> {
            Trainee created = new Trainee();
            created.setUser(user);
            return created;
        });

        if (trainee.getId() == null) {
            trainee.setTraineeCode(traineeCode);
            trainee.setCurrentClass(currentClass);
            trainee.setMajor(major);
            trainee.setGpa(gpa);
            trainee.setAcademicStatus(academicStatus);
            trainee.setUniversity(university);
            trainee.setEnrollmentDate(enrollmentDate);
        } else {
            if (trainee.getTraineeCode() == null) trainee.setTraineeCode(traineeCode);
            if (trainee.getCurrentClass() == null) trainee.setCurrentClass(currentClass);
            if (trainee.getMajor() == null) trainee.setMajor(major);
            if (trainee.getGpa() == null) trainee.setGpa(gpa);
            if (trainee.getAcademicStatus() == null) trainee.setAcademicStatus(academicStatus);
            if (trainee.getUniversity() == null) trainee.setUniversity(university);
            if (trainee.getEnrollmentDate() == null) trainee.setEnrollmentDate(enrollmentDate);
        }

        trainee.setIsActive(true);
        traineeRepository.save(trainee);
    }

    private void ensureInstructorWithRole(
            String email,
            String rawPassword,
            String firstName,
            String lastName,
            Role role,
            boolean replaceExistingRoles,
            String phone,
            LocalDate dateOfBirth,
            Gender gender,
            String address,
            String specialization,
            String degree,
            Integer experienceYears,
            String contractType,
            String bio,
            Level level
    ) {
        User user = findOrCreateUser(email, rawPassword, firstName, lastName,
                phone, dateOfBirth, gender, address, Instructor::new);
        user.setUserCode(null);
        user.setUserType(UserType.INSTRUCTOR);
        user.setUserTypes(new HashSet<>(Set.of(UserType.INSTRUCTOR)));
        if (replaceExistingRoles) {
            user.clearRoleAssignments();
        }
        if (role != null) {
            user.addRole(role);
        }
        if (level != null && user.getLevel() == null) {
            user.setLevel(level);
        }
        userRepository.save(user);

        Instructor instructor = instructorRepository.findByUserId(user.getId()).orElseGet(() -> {
            Instructor created = new Instructor();
            created.setUser(user);
            return created;
        });

        if (instructor.getId() == null) {
            instructor.setSpecialization(specialization);
            instructor.setDegree(degree);
            instructor.setExperienceYears(experienceYears);
            instructor.setContractType(contractType);
            instructor.setBio(bio);
        } else {
            if (instructor.getSpecialization() == null) instructor.setSpecialization(specialization);
            if (instructor.getDegree() == null) instructor.setDegree(degree);
            if (instructor.getExperienceYears() == null) instructor.setExperienceYears(experienceYears);
            if (instructor.getContractType() == null) instructor.setContractType(contractType);
            if (instructor.getBio() == null) instructor.setBio(bio);
        }

        instructor.setIsActive(true);
        instructorRepository.save(instructor);
    }

    private void assignDepartment(String email, String departmentCode) {
        userRepository.findByEmail(email).ifPresent(user ->
                departmentRepository.findByCode(departmentCode).ifPresent(department -> {
                    user.assignDepartments(List.of(department));
                    userRepository.save(user);
                }));
    }

    private void assignDepartment(String email, String departmentCode, Role scopedRole) {
        userRepository.findByEmail(email).ifPresent(user ->
                departmentRepository.findByCode(departmentCode).ifPresent(department -> {
                    user.assignDepartments(List.of(department));
                    if (scopedRole != null) {
                        if (user.getRoleAssignments() != null) {
                            user.getRoleAssignments().removeIf(assignment ->
                                    assignment.getRole() != null
                                            && assignment.getRole().getId() != null
                                            && assignment.getRole().getId().equals(scopedRole.getId())
                                            && assignment.getScopeType() == ScopeType.GLOBAL);
                        }
                        user.assignRole(scopedRole, ScopeType.DEPARTMENT, department);
                    }
                    userRepository.save(user);
                }));
    }

    private void deactivateLegacyJaneAccount() {
        userRepository.findByEmail(LEGACY_JANE_EMAIL).ifPresent(legacyUser -> {
            if (Boolean.TRUE.equals(legacyUser.getIsActive())) {
                UserAccountStateRules.apply(legacyUser, UserStatus.DEACTIVATED);
                userRepository.save(legacyUser);
                log.info("Disabled legacy seed user: {}", LEGACY_JANE_EMAIL);
            }
        });
    }
}
