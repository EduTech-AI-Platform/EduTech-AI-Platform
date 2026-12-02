package fa.training.userservice.usermanagement.rbac.authorization;

import fa.training.userservice.base.crud.authorization.CrudAuthorizationPolicy;
import fa.training.userservice.security.UserPrincipal;
import fa.training.userservice.usermanagement.rbac.assignment.ScopeType;
import lombok.RequiredArgsConstructor;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.util.Collection;
import java.util.Set;
import java.util.stream.Collectors;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;

@Service("permissionAuthorizationService")
@RequiredArgsConstructor
public class PermissionAuthorizationService implements CrudAuthorizationPolicy {

    private final DepartmentScopeResolver scopeResolver;

    public boolean hasPermission(String permissionCode) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null && authentication.isAuthenticated()
                && authentication.getAuthorities().stream()
                .anyMatch(authority -> authority.getAuthority().equalsIgnoreCase(permissionCode));
    }

    @Override
    public void assertPermission(String permissionCode) {
        if (!hasPermission(permissionCode)) {
            throw new AccessDeniedException("Missing permission: " + permissionCode);
        }
    }

    public ScopeAccess currentScope(String permissionCode) {
        return scopeResolver.resolve(currentPrincipal(), permissionCode);
    }

    @Override
    public void assertGlobalScope(String permissionCode) {
        assertPermission(permissionCode);
        if (!currentScope(permissionCode).global()) {
            throw new AccessDeniedException("This operation requires a global scope");
        }
    }

    public void assertAssignmentScope(
            String permissionCode,
            ScopeType targetScopeType,
            Long targetDepartmentId,
            Long targetUserDepartmentId
    ) {
        assertPermission(permissionCode);
        ScopeAccess actorScope = currentScope(permissionCode);
        if (actorScope.global()) {
            return;
        }

        if (targetScopeType != ScopeType.DEPARTMENT
                || targetDepartmentId == null
                || !actorScope.departmentIds().contains(targetDepartmentId)
                || targetUserDepartmentId == null
                || !actorScope.departmentIds().contains(targetUserDepartmentId)) {
            throw new AccessDeniedException("Role assignment is outside the assigned department scope");
        }
    }

    @Override
    public void assertEntityScope(String permissionCode, Object entity) {
        assertPermission(permissionCode);
        ScopeAccess scope = currentScope(permissionCode);
        if (entity instanceof DepartmentScopedEntity scopedEntity) {
            if (scope.global()) {
                return;
            }
            Set<Long> departmentIds = scopedEntity.getDepartmentIds();
            if (departmentIds.stream().noneMatch(scope.departmentIds()::contains)) {
                throw new AccessDeniedException("Entity is outside the assigned department scope");
            }
            return;
        }
        if (!scope.global()) {
            throw new AccessDeniedException("This operation requires a global scope");
        }
    }

    @Override
    public <E> Specification<E> applyDataScope(
            Specification<E> existing,
            Class<E> entityClass,
            String permissionCode
    ) {
        assertPermission(permissionCode);
        ScopeAccess scope = currentScope(permissionCode);
        if (DepartmentScopedEntity.class.isAssignableFrom(entityClass)) {
            if (scope.global()) {
                return existing;
            }
            if (scope.departmentIds().isEmpty()) {
                return and(existing, (root, query, cb) -> cb.disjunction());
            }
            Specification<E> departmentFilter = (root, query, cb) -> {
                jakarta.persistence.criteria.From<?, ?> scopeRoot = root;
                boolean hasDirectDepartment = hasAttribute(root.getModel(), "department");
                boolean hasUser = hasAttribute(root.getModel(), "user");
                if (!hasDirectDepartment && hasUser) {
                    scopeRoot = root.join("user", JoinType.LEFT);
                }
                Predicate primary = scopeRoot.get("department").get("id").in(scope.departmentIds());
                boolean hasAdditionalDepartments = hasAttribute(scopeRoot.getModel(), "departments");
                if (!hasAdditionalDepartments) {
                    return primary;
                }
                query.distinct(true);
                Predicate additional = scopeRoot.join("departments", JoinType.LEFT)
                        .get("id").in(scope.departmentIds());
                return cb.or(primary, additional);
            };
            return and(existing, departmentFilter);
        }

        if (!scope.global()) {
            throw new AccessDeniedException("This operation requires a global scope");
        }
        return existing;
    }

    @Override
    public <E> Collection<E> filterEntities(
            Collection<E> entities,
            Class<E> entityClass,
            String permissionCode
    ) {
        assertPermission(permissionCode);
        ScopeAccess scope = currentScope(permissionCode);
        if (DepartmentScopedEntity.class.isAssignableFrom(entityClass)) {
            if (scope.global()) {
                return entities;
            }
            return entities.stream()
                    .filter(entity -> entity instanceof DepartmentScopedEntity scoped
                            && scoped.getDepartmentIds().stream().anyMatch(scope.departmentIds()::contains))
                    .collect(Collectors.toList());
        }
        if (!scope.global()) {
            throw new AccessDeniedException("This operation requires a global scope");
        }
        return entities;
    }

    public Set<Long> accessibleDepartmentIds(String permissionCode) {
        assertPermission(permissionCode);
        return currentScope(permissionCode).departmentIds();
    }

    public boolean hasGlobalScope(String permissionCode) {
        return hasPermission(permissionCode) && currentScope(permissionCode).global();
    }

    private UserPrincipal currentPrincipal() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof UserPrincipal principal) {
            return principal;
        }
        return null;
    }

    private boolean hasAttribute(jakarta.persistence.metamodel.Bindable<?> model, String name) {
        if (!(model instanceof jakarta.persistence.metamodel.ManagedType<?> managed)) {
            return false;
        }
        return managed.getAttributes().stream()
                .anyMatch(attribute -> name.equals(attribute.getName()));
    }

    private <E> Specification<E> and(Specification<E> left, Specification<E> right) {
        return left == null ? right : left.and(right);
    }
}
