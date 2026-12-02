package fa.training.userservice.init;

import fa.training.userservice.usermanagement.managedtrainee.ManagedTraineeConstants;
import fa.training.userservice.usermanagement.rbac.permission.Permission;
import fa.training.userservice.usermanagement.rbac.permission.PermissionRepository;
import fa.training.userservice.usermanagement.rbac.role.Role;
import fa.training.userservice.usermanagement.rbac.role.RoleRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Slf4j
@Order(2)
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoleDataInitializer implements CommandLineRunner {

    public static final String ADMIN_ROLE = "ADMIN";
    public static final String STUDENT_ROLE = "STUDENT";
    public static final String TRAINEE_ROLE = "TRAINEE";
    public static final String TEACHER_ROLE = "TEACHER";
    public static final String INSTRUCTOR_ROLE = "INSTRUCTOR";
    public static final String DEPARTMENT_MANAGER_ROLE = "DEPARTMENT_MANAGER";

    /**
     * Instructor-facing features that ADMIN must not receive through the "all permissions" seed.
     * They are revoked from ADMIN on every startup; grant them to other roles via the Roles screen.
     */
    public static final Set<String> ADMIN_EXCLUDED_PERMISSIONS = Set.of(
            ManagedTraineeConstants.MY_TRAINEE_READ,
            ManagedTraineeConstants.INSTRUCTOR_TRAINEE_READ
    );
    public static final String CLASS_ADMIN_ROLE = "CLASS_ADMIN";
    public static final String MASTER_TRAINER_ROLE = "MASTER_TRAINER";
    public static final String TRAINER_ROLE = "TRAINER";

    RoleRepository roleRepository;
    PermissionRepository permissionRepository;

    @Override
    @Transactional
    public void run(String... args) {
        List<Permission> allPermissions = permissionRepository.findAll();

        List<Permission> adminPermissions = allPermissions.stream()
                .filter(permission -> !isExcludedForAdmin(permission))
                .toList();
        ensureSeedRole(ADMIN_ROLE, adminPermissions);
        revokeRolePermissions(ADMIN_ROLE, ADMIN_EXCLUDED_PERMISSIONS);
        ensureSeedRole(STUDENT_ROLE,
                findPermissions("TRAINEE_DASHBOARD_READ", "SCHEDULE_READ_SELF"));
        ensureSeedRole(TRAINEE_ROLE,
                findPermissions("TRAINEE_DASHBOARD_READ", "SCHEDULE_READ_SELF"));
        ensureSeedRole(TEACHER_ROLE,
                findPermissions("MENU_READ", "INSTRUCTOR_DASHBOARD_READ", "SCHEDULE_READ_SELF",
                        "BOOK_CREATE", "BOOK_READ", "BOOK_UPDATE", "BOOK_DELETE",
                        "ASSESSMENT_READ", "ASSESSMENT_CREATE", "ASSESSMENT_UPDATE", "ASSESSMENT_DELETE"));
        ensureSeedRole(INSTRUCTOR_ROLE,
                findPermissions("MENU_READ", "INSTRUCTOR_DASHBOARD_READ", "SCHEDULE_READ_SELF",
                        "BOOK_CREATE", "BOOK_READ", "BOOK_UPDATE", "BOOK_DELETE",
                        "ASSESSMENT_READ", "ASSESSMENT_CREATE", "ASSESSMENT_UPDATE", "ASSESSMENT_DELETE"));
        ensureSeedRole(DEPARTMENT_MANAGER_ROLE,
                findPermissions("USER_READ", "USER_CREATE", "USER_UPDATE", "USER_DELETE",
                        "USER_ASSIGN_ROLE", "USER_IMPORT", "USER_EXPORT", "MENU_READ"));

        // Feature & dashboard permissions that must exist on already-seeded roles too (add-only, never removes).
        ensureRolePermissions(STUDENT_ROLE, "TRAINEE_DASHBOARD_READ", "SKILL_READ");
        ensureRolePermissions(TRAINEE_ROLE, "TRAINEE_DASHBOARD_READ", "SKILL_READ");
        ensureRolePermissions(TEACHER_ROLE, "INSTRUCTOR_DASHBOARD_READ", "SKILL_READ","SCHEDULE_READ_SELF");
        ensureRolePermissions(INSTRUCTOR_ROLE, "INSTRUCTOR_DASHBOARD_READ", "MY_TRAINEE_READ", "SKILL_READ","SCHEDULE_READ_SELF");

        // Revoke mock book permissions from student / trainee
        revokeRolePermissions(STUDENT_ROLE, Set.of("BOOK_READ", "BOOK_CREATE", "BOOK_UPDATE", "BOOK_DELETE", "MENU_READ"));
        revokeRolePermissions(TRAINEE_ROLE, Set.of("BOOK_READ", "BOOK_CREATE", "BOOK_UPDATE", "BOOK_DELETE", "MENU_READ"));

        ensureSeedRole(CLASS_ADMIN_ROLE,
                findPermissions("MENU_READ", "TRAINING_CLASS_READ", "TRAINING_CLASS_CREATE", "TRAINING_CLASS_UPDATE", "TRAINING_CLASS_DELETE",
                        "ENROLLMENT_READ", "ENROLLMENT_CREATE", "ENROLLMENT_UPDATE", "ENROLLMENT_DELETE",
                        "CALENDAR_READ", "CALENDAR_UPDATE", "CALENDAR_ACTIVATE", "CALENDAR_EXPORT",
                        "ATTENDANCE_READ", "ATTENDANCE_UPDATE",
                        "CLASS_ACTIVITY_READ", "CLASS_ACTIVITY_CREATE",
                        "TOPIC_READ", "TRAINING_PROGRAM_READ", "SLOT_PATTERN_READ", "MILESTONE_READ",
                        "ACADEMY_BRAND_READ", "DELIVERY_TYPE_READ", "TRAINEE_TYPE_READ", "TRAINING_FORMAT_READ", "TECHNICAL_GROUP_READ",
                        "USER_READ", "TRAINEE_READ",
                        "TRAINEE_MARK_READ", "TRAINEE_MARK_UPDATE"));

        ensureSeedRole(MASTER_TRAINER_ROLE,
                findPermissions("MENU_READ", "TRAINING_CLASS_READ", "ENROLLMENT_READ",
                        "CALENDAR_READ", "CALENDAR_UPDATE", "CALENDAR_ACTIVATE", "CALENDAR_EXPORT",
                        "ATTENDANCE_READ", "ATTENDANCE_UPDATE",
                        "CLASS_ACTIVITY_READ", "CLASS_ACTIVITY_CREATE",
                        "TOPIC_READ", "TRAINING_PROGRAM_READ", "SLOT_PATTERN_READ", "MILESTONE_READ", "TECHNICAL_GROUP_READ",
                        "TRAINEE_MARK_READ", "TRAINEE_MARK_UPDATE"));

        ensureSeedRole(TRAINER_ROLE,
                findPermissions("MENU_READ", "TRAINING_CLASS_READ", "ENROLLMENT_READ",
                        "CALENDAR_READ", "CALENDAR_EXPORT",
                        "ATTENDANCE_READ", "ATTENDANCE_UPDATE",
                        "TOPIC_READ",
                        "TRAINEE_MARK_READ", "TRAINEE_MARK_UPDATE"));

        log.info("Ensured default role records with idempotent permissions.");
    }

    private void ensureSeedRole(String roleName, Collection<Permission> permissions) {
        Role role = roleRepository.findByName(roleName).orElseGet(() -> {
            Role created = new Role();
            created.setName(roleName);
            created.setIsActive(true);
            created.setPermissions(new HashSet<>(permissions));
            return created;
        });

        // Seed defaults when first created, or idempotently add missing permissions if role already exists
        if (role.getId() == null) {
            roleRepository.save(role);
        } else {
            if (role.getPermissions() == null) {
                role.setPermissions(new HashSet<>());
            }
            boolean changed = role.getPermissions().addAll(permissions);
            if (changed) {
                roleRepository.save(role);
            }
        }
    }

    /**
     * Adds the given permissions to an existing role when they are missing.
     * Unlike {@link #ensureSeedRole}, this also applies to roles created before the permission existed,
     * and it never removes permissions an administrator configured.
     */
    private void ensureRolePermissions(String roleName, String... codes) {
        roleRepository.findByName(roleName).ifPresent(role -> {
            if (role.getPermissions() == null) {
                role.setPermissions(new HashSet<>());
            }
            boolean changed = false;
            for (Permission permission : findPermissions(codes)) {
                boolean alreadyGranted = role.getPermissions().stream()
                        .anyMatch(existing -> existing.getCode() != null
                                && existing.getCode().equalsIgnoreCase(permission.getCode()));
                if (!alreadyGranted) {
                    role.getPermissions().add(permission);
                    changed = true;
                }
            }
            if (changed) {
                roleRepository.save(role);
                log.info("Granted missing permissions {} to role {}.", String.join(", ", codes), roleName);
            }
        });
    }

    private static boolean isExcludedForAdmin(Permission permission) {
        return permission.getCode() != null
                && ADMIN_EXCLUDED_PERMISSIONS.contains(permission.getCode().trim().toUpperCase(Locale.ROOT));
    }

    /** Removes the given permissions from a role if present (covers databases seeded by older versions). */
    private void revokeRolePermissions(String roleName, Set<String> codes) {
        roleRepository.findByName(roleName).ifPresent(role -> {
            if (role.getPermissions() == null) {
                return;
            }
            boolean changed = role.getPermissions().removeIf(permission -> permission.getCode() != null
                    && codes.contains(permission.getCode().trim().toUpperCase(Locale.ROOT)));
            if (changed) {
                roleRepository.save(role);
                log.info("Revoked permissions {} from role {}.", String.join(", ", codes), roleName);
            }
        });
    }

    private List<Permission> findPermissions(String... codes) {
        List<Permission> permissions = new ArrayList<>();
        for (String code : codes) {
            permissionRepository.findByCode(code)
                    .or(() -> permissionRepository.findByName(code))
                    .ifPresent(permissions::add);
        }
        return permissions;
    }
}
