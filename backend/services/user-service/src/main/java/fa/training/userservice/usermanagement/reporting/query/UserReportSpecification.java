package fa.training.userservice.usermanagement.reporting.query;

import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.usermanagement.department.DepartmentRepository;
import fa.training.userservice.usermanagement.rbac.authorization.DepartmentScopeResolver;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.reporting.dto.UserReportCriteria;
import fa.training.userservice.usermanagement.reporting.service.UserReportAuthorizationService.Access;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;
import java.util.*;

@Component @RequiredArgsConstructor
public class UserReportSpecification {
    private final DepartmentRepository departments;
    private final DepartmentScopeResolver resolver;

    public Set<Long> visibleDepartments(UserReportCriteria c, Access access) {
        if (c.createdFrom() != null && c.createdTo() != null && c.createdFrom().isAfter(c.createdTo()))
            throw new BadRequestException("Start date must not be after end date");
        if (c.createdTo() != null && c.createdTo().getYear() >= 9999)
            throw new BadRequestException("End date is out of range");
        if (c.departmentId() == null) return access.global() ? null : access.departmentIds();
        if (!access.allows(c.departmentId())) throw new AccessDeniedException("Department is outside report scope");
        var department = departments.findById(c.departmentId())
                .orElseThrow(() -> new BadRequestException("Department not found"));
        Set<Long> ids = c.includeDescendants() ? resolver.expandDepartmentTree(Set.of(department.getId()))
                : Set.of(department.getId());
        Set<Long> visible = new HashSet<>(ids);
        if (!access.global()) visible.retainAll(access.departmentIds());
        return Set.copyOf(visible);
    }

    public Specification<User> build(UserReportCriteria c, Access access, Set<Long> visible) {
        return (root, query, cb) -> {
            query.distinct(true);
            List<Predicate> p = new ArrayList<>();
            if (visible != null) {
                var memberships = root.join("departments", JoinType.LEFT);
                p.add(cb.or(root.get("department").get("id").in(visible), memberships.get("id").in(visible)));
            }
            if (c.status() != null) p.add(cb.equal(root.get("status"), c.status()));
            if (c.setupCompleted() != null) p.add(c.setupCompleted()
                    ? cb.isNotNull(root.get("accountSetupCompletedAt")) : cb.isNull(root.get("accountSetupCompletedAt")));
            if (c.createdFrom() != null) p.add(cb.greaterThanOrEqualTo(root.get("createdAt"), c.createdFrom().atStartOfDay()));
            if (c.createdTo() != null) p.add(cb.lessThan(root.get("createdAt"), c.createdTo().plusDays(1).atStartOfDay()));
            if (c.search() != null) {
                String term = "%" + c.search().toLowerCase(Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
                p.add(cb.or(cb.like(cb.lower(root.get("email")), term, '\\'),
                        cb.like(cb.lower(root.get("userCode")), term, '\\'),
                        cb.like(cb.lower(root.get("firstName")), term, '\\'),
                        cb.like(cb.lower(root.get("lastName")), term, '\\'),
                        cb.like(cb.lower(cb.concat(cb.concat(cb.coalesce(root.get("firstName"), ""), " "), cb.coalesce(root.get("lastName"), ""))), term, '\\')));
            }
            if (c.roleId() != null) {
                var assignment = root.join("roleAssignments");
                var role = assignment.join("role");
                p.add(cb.equal(role.get("id"), c.roleId()));
                p.add(cb.isTrue(assignment.get("isActive"))); p.add(cb.isTrue(role.get("isActive")));
                if (!access.global()) p.add(cb.or(cb.equal(assignment.get("scopeType"),
                        fa.training.userservice.usermanagement.rbac.assignment.ScopeType.GLOBAL),
                        assignment.get("department").get("id").in(access.departmentIds())));
            }
            return cb.and(p.toArray(Predicate[]::new));
        };
    }
}
