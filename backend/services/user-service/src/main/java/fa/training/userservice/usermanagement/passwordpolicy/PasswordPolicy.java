package fa.training.userservice.usermanagement.passwordpolicy;

import fa.training.userservice.base.crud.domain.BaseEntity;
import fa.training.userservice.init.annotation.ResourceMenu;
import fa.training.userservice.init.annotation.ResourcePermission;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.*;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "password_policies")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourcePermission("PASSWORD_POLICY")
@ResourceMenu(
        title = "System Management",
        group = "System Management",
        icon = "settings",
        url = "/system-settings",
        order = 6,
        permission = "PASSWORD_POLICY_READ"
)
public class PasswordPolicy extends BaseEntity {

    @Column(nullable = false, length = 100)
    @Builder.Default
    String name = "Default System Policy";

    @Column(name = "min_length", nullable = false)
    @Builder.Default
    Integer minLength = 8;

    @Column(name = "max_length", nullable = false)
    @Builder.Default
    Integer maxLength = 16;

    @Column(name = "require_uppercase", nullable = false)
    @Builder.Default
    Boolean requireUppercase = true;

    @Column(name = "require_lowercase", nullable = false)
    @Builder.Default
    Boolean requireLowercase = true;

    @Column(name = "require_digit", nullable = false)
    @Builder.Default
    Boolean requireDigit = true;

    @Column(name = "require_special_char", nullable = false)
    @Builder.Default
    Boolean requireSpecialChar = true;
}
