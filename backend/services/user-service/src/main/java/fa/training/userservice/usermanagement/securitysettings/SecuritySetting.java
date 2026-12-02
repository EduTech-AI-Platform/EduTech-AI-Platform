package fa.training.userservice.usermanagement.securitysettings;

import fa.training.userservice.base.crud.domain.BaseEntity;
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
@Table(name = "system_security_settings")
@FieldDefaults(level = AccessLevel.PRIVATE)
public class SecuritySetting extends BaseEntity {

    @Column(name = "rate_limit_enabled", nullable = false)
    @Builder.Default
    Boolean rateLimitEnabled = true;

    @Column(name = "rate_limit_window_seconds", nullable = false)
    @Builder.Default
    Integer rateLimitWindowSeconds = 60;

    @Column(name = "rate_limit_warning_threshold", nullable = false)
    @Builder.Default
    Integer rateLimitWarningThreshold = 60;

    @Column(name = "rate_limit_block_threshold", nullable = false)
    @Builder.Default
    Integer rateLimitBlockThreshold = 120;

    @Column(name = "rate_limit_cooldown_seconds", nullable = false)
    @Builder.Default
    Integer rateLimitCooldownSeconds = 120;

    @Column(name = "rate_limit_warning_cooldown_seconds", nullable = false)
    @Builder.Default
    Integer rateLimitWarningCooldownSeconds = 30;

    @Column(name = "max_failed_login_attempts", nullable = false)
    @Builder.Default
    Integer maxFailedLoginAttempts = 5;

    @Column(name = "lockout_duration_minutes", nullable = false)
    @Builder.Default
    Long lockoutDurationMinutes = 15L;
}

