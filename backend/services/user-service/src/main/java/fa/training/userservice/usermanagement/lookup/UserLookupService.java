package fa.training.userservice.usermanagement.lookup;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import fa.training.userservice.base.crud.domain.BaseEntity;
import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.usermanagement.department.DepartmentRepository;
import fa.training.userservice.usermanagement.rbac.authorization.PermissionAuthorizationService;
import fa.training.userservice.usermanagement.rbac.authorization.ScopeAccess;
import fa.training.userservice.usermanagement.rbac.level.LevelRepository;
import fa.training.userservice.usermanagement.rbac.role.RoleRepository;
import fa.training.userservice.usermanagement.rbac.skill.SkillRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;
import java.util.function.Function;

@Service
@RequiredArgsConstructor
public class UserLookupService {
    private final DepartmentRepository departments;
    private final LevelRepository levels;
    private final RoleRepository roles;
    private final SkillRepository skills;
    private final PermissionAuthorizationService authorization;

    @Transactional(readOnly = true)
    public Page<UserLookupOption> get(String kind, String resource, int page, int size) {
        if (!Set.of("USER", "TRAINEE", "INSTRUCTOR").contains(resource)) {
            throw new BadRequestException("Unsupported user lookup resource");
        }
        String permission = resource + "_READ";
        authorization.assertPermission(permission);
        ScopeAccess scope = authorization.currentScope(permission);
        if (!scope.global() && scope.departmentIds().isEmpty()) {
            throw new AccessDeniedException("No accessible department for this lookup");
        }
        PageRequest paging = PageRequest.of(Math.max(0, page), Math.max(1, Math.min(100, size)), Sort.by("id"));
        return switch (kind) {
            case "departments" -> query(departments, paging, scope, true,
                    d -> new UserLookupOption(d.getId(), d.getName(), d.getCode(), null, true));
            case "levels" -> query(levels, paging, scope, false,
                    l -> new UserLookupOption(l.getId(), l.getName(), l.getCode(), l.getType(), true));
            case "roles" -> query(roles, paging, scope, false,
                    r -> new UserLookupOption(r.getId(), r.getName(), r.getName(), null, true));
            case "skills" -> query(skills, paging, scope, false,
                    s -> new UserLookupOption(s.getId(), s.getName(), s.getCode(), null, true));
            default -> throw new BadRequestException("Unsupported user lookup kind");
        };
    }

    private <E extends BaseEntity> Page<UserLookupOption> query(BaseCrudRepository<E, Long> repository,
            PageRequest paging, ScopeAccess scope, boolean departmentOwned, Function<E, UserLookupOption> mapper) {
        Specification<E> filter = (root, query, cb) -> {
            var active = cb.isTrue(root.get("isActive"));
            return departmentOwned && !scope.global()
                    ? cb.and(active, root.get("id").in(scope.departmentIds())) : active;
        };
        return repository.findAll(filter, paging).map(mapper);
    }
}
