package fa.training.userservice.usermanagement.rbac.authorization;

import java.util.Set;

public record ScopeAccess(boolean global, Set<Long> departmentIds) {
    public static ScopeAccess denied() {
        return new ScopeAccess(false, Set.of());
    }
}