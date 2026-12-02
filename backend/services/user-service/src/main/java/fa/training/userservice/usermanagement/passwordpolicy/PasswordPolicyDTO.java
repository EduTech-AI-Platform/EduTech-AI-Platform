package fa.training.userservice.usermanagement.passwordpolicy;

import fa.training.userservice.base.crud.dto.BaseDTO;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.*;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class PasswordPolicyDTO extends BaseDTO {

    @NotBlank(message = "Policy name is required")
    String name;

    @NotNull(message = "Minimum length is required")
    @Min(value = 1, message = "Minimum length must be at least 1 character")
    @Max(value = 128, message = "Minimum length cannot exceed 128 characters")
    Integer minLength;

    @NotNull(message = "Maximum length is required")
    @Min(value = 1, message = "Maximum length must be at least 1 character")
    @Max(value = 256, message = "Maximum length cannot exceed 256 characters")
    Integer maxLength;

    @NotNull(message = "Require uppercase setting is required")
    Boolean requireUppercase;

    @NotNull(message = "Require lowercase setting is required")
    Boolean requireLowercase;

    @NotNull(message = "Require digit setting is required")
    Boolean requireDigit;

    @NotNull(message = "Require special character setting is required")
    Boolean requireSpecialChar;
}
