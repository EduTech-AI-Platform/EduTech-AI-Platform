package fa.training.userservice.usermanagement.securitysettings;

import fa.training.userservice.base.crud.dto.BaseDTO;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.*;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class SecuritySettingDTO extends BaseDTO {

    Long id;

    @NotNull
    Boolean rateLimitEnabled;

    @NotNull
    @Min(10)
    @Max(3600)
    Integer rateLimitWindowSeconds;

    @NotNull
    @Min(5)
    @Max(10000)
    Integer rateLimitWarningThreshold;

    @NotNull
    @Min(10)
    @Max(20000)
    Integer rateLimitBlockThreshold;

    @NotNull
    @Min(10)
    @Max(86400)
    Integer rateLimitCooldownSeconds;

    @NotNull
    @Min(5)
    @Max(3600)
    Integer rateLimitWarningCooldownSeconds;

    @NotNull
    @Min(3)
    @Max(20)
    Integer maxFailedLoginAttempts;

    @NotNull
    @Min(1)
    @Max(1440)
    Long lockoutDurationMinutes;
}
