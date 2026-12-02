package fa.training.userservice.usermanagement.rbac.authorization;

import java.util.Locale;
import java.util.Set;

/** System-wide catalogs, settings and alerts have no department-owned data. */
public final class PermissionScopeRules {
    private static final Set<String> GLOBAL_RESOURCES = Set.of(
            "ROLE", "PERMISSION", "MENU", "PASSWORD_POLICY", "SECURITY_ALERT", "AUDIT");
    private static final Set<String> READ_ONLY_RESOURCES = Set.of(
            "SKILL", "SKILL_CATEGORY", "USER_LEVEL", "LOCATION", "DEPARTMENT");

    private PermissionScopeRules() { }

    public static boolean requiresGlobalScope(String code) {
        if (code == null) return false;
        String normalized = code.trim().toUpperCase(Locale.ROOT);
        int separator = normalized.lastIndexOf('_');
        if (separator <= 0) return false;
        String resource = normalized.substring(0, separator);
        return Set.of("USER_CREATE", "USER_IMPORT", "USER_DELETE", "USER_ASSIGN_ROLE", "TRAINEE_CREATE", "TRAINEE_IMPORT", "TRAINEE_DELETE", "INSTRUCTOR_CREATE", "INSTRUCTOR_IMPORT", "INSTRUCTOR_DELETE").contains(normalized)
                || GLOBAL_RESOURCES.contains(resource)
                || (READ_ONLY_RESOURCES.contains(resource) && !normalized.endsWith("_READ"));
    }

    public static boolean isSharedCatalogRead(String code) {
        if (code == null) return false;
        String normalized = code.trim().toUpperCase(Locale.ROOT);
        return Set.of("SKILL_READ", "SKILL_CATEGORY_READ", "USER_LEVEL_READ", "LOCATION_READ").contains(normalized);
    }
}
