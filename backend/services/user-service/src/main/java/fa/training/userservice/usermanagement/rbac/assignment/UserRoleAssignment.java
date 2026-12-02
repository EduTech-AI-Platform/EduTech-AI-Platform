package fa.training.userservice.usermanagement.rbac.assignment;

import fa.training.userservice.base.crud.domain.BaseEntity;
import fa.training.userservice.init.annotation.ResourceMenu;
import fa.training.userservice.usermanagement.department.Department;
import fa.training.userservice.usermanagement.rbac.role.Role;
import fa.training.userservice.usermanagement.rbac.user.User;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "user_role_assignments", uniqueConstraints = {
        @UniqueConstraint(columnNames = {"user_id", "role_id", "scope_type", "department_id"})
})
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourceMenu(
        title = "Role Assignments",
        group = "RBAC Management",
        icon = "roles",
        url = "/user-role-assignments",
        order = 9,
        permission = "USER_ASSIGN_ROLE"
)
public class UserRoleAssignment extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    User user;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "role_id", nullable = false)
    Role role;

    @Enumerated(EnumType.STRING)
    @Column(name = "scope_type", nullable = false, length = 20)
    ScopeType scopeType;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "department_id")
    Department department;
}