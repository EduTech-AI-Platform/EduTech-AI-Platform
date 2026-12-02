package fa.training.userservice.init;

import fa.training.userservice.base.crud.CrudAction;
import fa.training.userservice.init.annotation.ResourcePermission;
import fa.training.userservice.usermanagement.rbac.permission.Permission;
import fa.training.userservice.usermanagement.rbac.permission.PermissionRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.metamodel.EntityType;
import jakarta.persistence.metamodel.Metamodel;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.beans.factory.config.BeanDefinition;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider;
import org.springframework.core.annotation.Order;
import org.springframework.core.type.filter.AnnotationTypeFilter;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Set;

@Order(1)
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PermissionInitializer implements CommandLineRunner {

    PermissionRepository permissionRepository;

    @PersistenceContext
    EntityManager entityManager;

    @Override
    @Transactional
    public void run(String... args) {
        Metamodel metamodel = entityManager.getMetamodel();
        for (EntityType<?> entity : metamodel.getEntities()) {
            Class<?> clazz = entity.getJavaType();
            if (clazz.isAnnotationPresent(ResourcePermission.class)) {
                generatePermissions(clazz);
            }
        }
        registerMarkerClassPermissions();
        ensurePermission("USER", "ASSIGN_ROLE");
        ensurePermission("USER", "SUSPEND");
        ensurePermission("USER", "DEACTIVATE");
        ensurePermission("USER", "REACTIVATE");
        ensurePermission("USER_SESSION", "READ");
        ensurePermission("USER_SESSION", "REVOKE");
        ensurePermission("CALENDAR", "ACTIVATE");
        ensurePermission("SCHEDULE", "READ_SELF");
        ensurePermission("SECURITY_ALERT", "READ");
        ensurePermission("TRAINEE_DASHBOARD", "READ");
        ensurePermission("INSTRUCTOR_DASHBOARD", "READ");
    }

    private void registerMarkerClassPermissions() {
        ClassPathScanningCandidateComponentProvider scanner = new ClassPathScanningCandidateComponentProvider(false);
        scanner.addIncludeFilter(new AnnotationTypeFilter(ResourcePermission.class));
        for (BeanDefinition candidate : scanner.findCandidateComponents("fa.training.userservice")) {
            try {
                generatePermissions(Class.forName(candidate.getBeanClassName()));
            } catch (ClassNotFoundException ex) {
                throw new IllegalStateException(ex);
            }
        }
    }

    private void generatePermissions(Class<?> entityClass) {
        ResourcePermission annotation = entityClass.getAnnotation(ResourcePermission.class);
        if (annotation == null) {
            return;
        }

        Set<String> actions = new LinkedHashSet<>();
        if (annotation.actions().length > 0) {
            for (String action : annotation.actions()) {
                if (action != null && !action.isBlank()) {
                    actions.add(action.trim().toUpperCase(Locale.ROOT));
                }
            }
        } else {
            for (CrudAction action : CrudAction.values()) {
                actions.add(action.name());
            }
            actions.add("IMPORT");
            actions.add("EXPORT");
        }

        for (String action : actions) {
            ensurePermission(annotation.value(), action);
        }
    }

    private void ensurePermission(String resource, String action) {
        String normalizedResource = resource.trim().toUpperCase(Locale.ROOT);
        String normalizedAction = action.trim().toUpperCase(Locale.ROOT);
        String code = normalizedResource + "_" + normalizedAction;

        if (permissionRepository.findByCode(code).isPresent()
                || permissionRepository.findByName(code).isPresent()) {
            return;
        }

        Permission permission = Permission.builder()
                .name(code)
                .code(code)
                .resource(normalizedResource)
                .moduleCode(normalizedResource)
                .functionCode(normalizedResource)
                .action(normalizedAction)
                .description("Auto generated permission")
                .build();
        permissionRepository.save(permission);
    }
}
