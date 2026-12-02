package fa.training.courseservice.usermanagement.rbac.authorization;

import fa.training.courseservice.base.crud.authorization.CrudAuthorizationPolicy;
import fa.training.courseservice.security.CurrentActor;
import fa.training.courseservice.security.UserServicePermissionResolver;
import lombok.RequiredArgsConstructor;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;

import java.util.Collection;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class PermissionAuthorizationService implements CrudAuthorizationPolicy {

    private final UserServicePermissionResolver permissionResolver;

    public void assertPermission(String permission) {
        if (!hasPermission(permission)) {
            throw new AccessDeniedException("Missing required permission: " + permission);
        }
    }

    public boolean hasPermission(String permission) {
        CurrentActor actor = CurrentActor.current().orElse(null);
        if (actor == null) {
            return false;
        }
        if (actor.hasRole("ADMIN")) {
            return true;
        }
        return actor.hasPermission(permission);
    }

    @Override
    public void assertGlobalScope(String permission) {
        CurrentActor actor = CurrentActor.require();
        if (actor.hasRole("ADMIN")) {
            return;
        }
        var access = currentAccess(actor);
        if (!access.globalPermissionCodes().contains(permission)) {
            throw new AccessDeniedException("Global scope is required for permission: " + permission);
        }
    }

    @Override
    public void assertEntityScope(String permission, Object entity) {
        if (!(entity instanceof DepartmentScopedEntity scoped)) {
            return;
        }
        Long departmentId = scoped.getDepartmentId();
        if (departmentId == null) {
            return;
        }
        CurrentActor actor = CurrentActor.require();
        if (actor.hasRole("ADMIN")) {
            return;
        }
        var access = currentAccess(actor);
        if (access.globalPermissionCodes().contains(permission) || access.departmentIds().contains(departmentId)) {
            return;
        }
        throw new AccessDeniedException("Department out of scope for permission: " + permission);
    }

    public <E> Specification<E> applyDataScope(Specification<E> baseSpec, Class<E> entityClass, String permission) {
        CurrentActor actor = CurrentActor.current().orElse(null);
        if (actor == null || actor.hasRole("ADMIN") || !DepartmentScopedEntity.class.isAssignableFrom(entityClass)) {
            return baseSpec;
        }
        var access = currentAccess(actor);
        if (access.globalPermissionCodes().contains(permission)) {
            return baseSpec;
        }
        Set<Long> deptIds = access.departmentIds();
        Specification<E> scopeSpec = (root, query, cb) -> {
            if (deptIds.isEmpty()) {
                return cb.isNull(root.get("departmentId"));
            }
            return cb.or(cb.isNull(root.get("departmentId")), root.get("departmentId").in(deptIds));
        };
        return baseSpec == null ? scopeSpec : baseSpec.and(scopeSpec);
    }

    public <E> List<E> filterEntities(Collection<E> entities, Class<E> entityClass, String permission) {
        if (entities == null || entities.isEmpty()) {
            return List.of();
        }
        CurrentActor actor = CurrentActor.current().orElse(null);
        if (actor == null || actor.hasRole("ADMIN") || !DepartmentScopedEntity.class.isAssignableFrom(entityClass)) {
            return List.copyOf(entities);
        }
        var access = currentAccess(actor);
        if (access.globalPermissionCodes().contains(permission)) {
            return List.copyOf(entities);
        }
        Set<Long> deptIds = access.departmentIds();
        return entities.stream()
                .filter(e -> !(e instanceof DepartmentScopedEntity scoped)
                        || scoped.getDepartmentId() == null
                        || deptIds.contains(scoped.getDepartmentId()))
                .toList();
    }

    private UserServicePermissionResolver.AccessSnapshot currentAccess(CurrentActor actor) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String token = (auth != null && auth.getCredentials() instanceof Jwt jwt) ? jwt.getTokenValue() : null;
        return permissionResolver.resolveAccess(actor.userId(), token);
    }
}
