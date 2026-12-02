package fa.training.userservice.usermanagement.rbac.staff;

import fa.training.userservice.init.annotation.ResourcePermission;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserType;
import jakarta.persistence.Entity;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import lombok.experimental.SuperBuilder;
import lombok.experimental.FieldDefaults;

/**
 * Staff subtype for staff members (administrators, managers, coordinators, officers, etc.).
 * Authorization is governed by User roles, not by UserType.
 */
@Entity
@Table(name = "staff")
@SuperBuilder
@NoArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourcePermission("USER")
public class Staff extends User {

    @PrePersist
    public void ensureStaffDefaults() {
        if (this.getUserType() == null) {
            this.setUserType(UserType.STAFF);
        }
    }
}
