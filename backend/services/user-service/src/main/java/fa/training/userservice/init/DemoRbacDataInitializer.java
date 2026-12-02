package fa.training.userservice.init;

import fa.training.userservice.usermanagement.account.UserAccountStateRules;
import fa.training.userservice.usermanagement.rbac.role.Role;
import fa.training.userservice.usermanagement.rbac.role.RoleRepository;
import fa.training.userservice.usermanagement.rbac.staff.Staff;
import fa.training.userservice.usermanagement.rbac.trainee.AcademicStatus;
import fa.training.userservice.usermanagement.rbac.trainee.Trainee;
import fa.training.userservice.usermanagement.rbac.trainee.TraineeRepository;
import fa.training.userservice.usermanagement.rbac.user.Gender;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import fa.training.userservice.usermanagement.rbac.user.UserStatus;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;

@Slf4j
@Profile("dev")
@Order(25)
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DemoRbacDataInitializer implements CommandLineRunner {

    UserRepository userRepository;
    RoleRepository roleRepository;
    TraineeRepository traineeRepository;
    PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(String... args) {
        log.info("Starting DemoRbacDataInitializer (@Profile('dev') @Order(25))...");

        Role classAdminRole = requiredRole(RoleDataInitializer.CLASS_ADMIN_ROLE);
        Role masterTrainerRole = requiredRole(RoleDataInitializer.MASTER_TRAINER_ROLE);
        Role trainerRole = requiredRole(RoleDataInitializer.TRAINER_ROLE);
        Role traineeRole = roleRepository.findByName("TRAINEE").orElse(null);

        findOrCreateUser("classadmin@example.com", "password123", "Lê", "Quản Lý", "CA0001", classAdminRole);
        findOrCreateUser("mastertrainer@example.com", "password123", "Trần", "Chuyên Gia", "MT0001", masterTrainerRole);
        findOrCreateUser("trainer@example.com", "password123", "Phạm", "Giảng Viên", "TR0001", trainerRole);

        ensureDemoTrainee("TR-2026-002", "trainee2@example.com", "TR001246", "Trần", "Thị Bích",
                Gender.FEMALE, LocalDate.of(2002, 5, 10), "Information Technology", 3.5,
                LocalDate.of(2026, 11, 5), traineeRole);
        ensureDemoTrainee("TR-2026-003", "trainee3@example.com", "TR001247", "Hoàng", "Văn Nam",
                Gender.MALE, LocalDate.of(2002, 8, 15), "Software Engineering", 3.2,
                LocalDate.of(2026, 10, 1), traineeRole);

        log.info("DemoRbacDataInitializer completed successfully.");
    }

    private void ensureDemoTrainee(String traineeCode, String email, String userCode,
                                   String firstName, String lastName, Gender gender,
                                   LocalDate dob, String major, double gpa,
                                   LocalDate enrollmentDate, Role traineeRole) {
        if (traineeRepository.findByTraineeCode(traineeCode).isPresent()) {
            return;
        }
        Trainee created = new Trainee();
        created.setEmail(email);
        created.setPasswordHash(passwordEncoder.encode("password123"));
        created.setUserCode(userCode);
        created.setTraineeCode(traineeCode);
        created.setFirstName(firstName);
        created.setLastName(lastName);
        created.setGender(gender);
        created.setDateOfBirth(dob);
        created.setMajor(major);
        created.setGpa(gpa);
        created.setAcademicStatus(AcademicStatus.STUDYING);
        created.setUniversity("FPT University");
        created.setEnrollmentDate(enrollmentDate);
        created.setIsActive(true);
        UserAccountStateRules.apply(created, UserStatus.ACTIVE);
        created.setAccountSetupCompletedAt(Instant.now());
        if (traineeRole != null) {
            created.addRole(traineeRole);
        }
        traineeRepository.save(created);
    }

    private User findOrCreateUser(String email, String rawPassword, String firstName, String lastName, String userCode, Role role) {
        User user = userRepository.findByEmail(email).orElseGet(Staff::new);
        if (user.getId() == null) {
            user.setEmail(email);
            user.setPasswordHash(passwordEncoder.encode(rawPassword));
            user.setFirstName(firstName);
            user.setLastName(lastName);
            user.setUserCode(userCode);
            user.setDateOfBirth(LocalDate.of(1992, 1, 1));
            user.setGender(Gender.MALE);
        }
        UserAccountStateRules.apply(user, UserStatus.ACTIVE);
        user.setAccountSetupCompletedAt(Instant.now());
        if (role != null) {
            user.addRole(role);
        }
        return userRepository.save(user);
    }

    private Role requiredRole(String roleName) {
        return roleRepository.findByName(roleName)
                .orElseThrow(() -> new IllegalStateException("Required role not found: " + roleName));
    }
}
