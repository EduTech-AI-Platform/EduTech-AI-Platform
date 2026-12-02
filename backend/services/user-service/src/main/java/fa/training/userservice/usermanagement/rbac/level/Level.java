package fa.training.userservice.usermanagement.rbac.level;

import fa.training.userservice.base.crud.domain.BaseEntity;
import fa.training.userservice.init.annotation.ResourceMenu;
import fa.training.userservice.init.annotation.ResourcePermission;
import fa.training.userservice.usermanagement.rbac.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;
import lombok.Builder;

import java.util.HashSet;
import java.util.Set;

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "user_levels")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourcePermission("USER_LEVEL")
@ResourceMenu(title = "User Levels", group = "RBAC Management", icon = "layers", url = "/user-levels", order = 4, permission = "USER_LEVEL_READ")
public class Level extends BaseEntity {

    @Column(nullable = false, unique = true, length = 50)
    String code;

    @Column(nullable = false, length = 120)
    String name;

    @Column(nullable = false, length = 50)
    String type;

    @Column(length = 255)
    String description;

    @OneToMany(mappedBy = "level")
    @Builder.Default
    Set<User> users = new HashSet<>();
}
