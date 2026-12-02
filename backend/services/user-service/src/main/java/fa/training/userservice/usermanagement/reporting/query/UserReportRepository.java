package fa.training.userservice.usermanagement.reporting.query;

import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.reporting.dto.UserReportSummaryDTO.Group;
import fa.training.userservice.usermanagement.reporting.dto.UserReportOptionsDTO.Option;
import fa.training.userservice.usermanagement.reporting.service.UserReportAuthorizationService.Access;
import fa.training.userservice.usermanagement.rbac.assignment.ScopeType;
import jakarta.persistence.EntityManager;
import jakarta.persistence.criteria.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Repository;
import java.util.*;

@Repository @RequiredArgsConstructor
public class UserReportRepository {
    private final EntityManager em;

    public List<Option> roles(Specification<User> spec, Access access) {
        var cb = em.getCriteriaBuilder(); var q = cb.createQuery(Object[].class); var user = q.from(User.class);
        var predicate = spec.toPredicate(user, q, cb);
        var assignment = user.join("roleAssignments"); var role = assignment.join("role");
        var department = assignment.join("department", JoinType.LEFT);
        predicate = cb.and(predicate, cb.isTrue(assignment.get("isActive")), cb.isTrue(role.get("isActive")));
        if (!access.global()) predicate = cb.and(predicate, cb.or(cb.equal(assignment.get("scopeType"), ScopeType.GLOBAL), department.get("id").in(access.departmentIds())));
        q.multiselect(role.get("id"), role.get("name")).where(predicate).distinct(true).orderBy(cb.asc(role.get("name")));
        return em.createQuery(q).getResultList().stream().map(r -> new Option((Long) r[0], (String) r[1])).toList();
    }

    public List<Group> group(Specification<User> spec, boolean department, Set<Long> visible) {
        var cb = em.getCriteriaBuilder();
        var q = cb.createQuery(Object[].class);
        var root = q.from(User.class);
        var predicate = spec.toPredicate(root, q, cb);
        Expression<?> key;
        Expression<String> label;
        if (department) {
            var member = root.join("departments", JoinType.LEFT);
            var primary = root.join("department", JoinType.LEFT);
            key = cb.coalesce(member.get("id"), primary.get("id"));
            label = cb.coalesce(member.get("name"), cb.coalesce(primary.get("name"), "Unassigned"));
            if (visible != null) predicate = cb.and(predicate, key.in(visible));
        } else {
            key = root.get("status"); label = root.get("status").as(String.class);
        }
        q.distinct(false).multiselect(key, label, cb.countDistinct(root.get("id")))
                .where(predicate).groupBy(key, label).orderBy(cb.asc(label));
        return em.createQuery(q).setHint("jakarta.persistence.query.timeout", 30000).getResultList().stream()
                .map(row -> new Group(Objects.toString(row[0], "UNASSIGNED"), Objects.toString(row[1], "Unknown"), ((Number) row[2]).longValue())).toList();
    }

    /** Fetch collections in bounded ID batches, without collection-fetch pagination. */
    public void warm(List<User> users) {
        for (int offset = 0; offset < users.size(); offset += 300) {
            var ids = users.subList(offset, Math.min(offset + 300, users.size())).stream().map(User::getId).toList();
            em.createQuery("select distinct u from User u left join fetch u.departments where u.id in :ids", User.class)
                    .setParameter("ids", ids).getResultList();
            em.createQuery("select distinct u from User u left join fetch u.roleAssignments a left join fetch a.role where u.id in :ids", User.class)
                    .setParameter("ids", ids).getResultList();
        }
    }
}
