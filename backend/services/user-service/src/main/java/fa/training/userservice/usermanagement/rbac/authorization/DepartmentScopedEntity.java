package fa.training.userservice.usermanagement.rbac.authorization;

import java.util.Set;

/** Marks entities whose rows are restricted by the acting user's department assignments. */
public interface DepartmentScopedEntity {
    Long getDepartmentId();

    /** All departments the entity belongs to. Defaults to the single {@link #getDepartmentId()}. */
    default Set<Long> getDepartmentIds() {
        Long departmentId = getDepartmentId();
        return departmentId == null ? Set.of() : Set.of(departmentId);
    }
}