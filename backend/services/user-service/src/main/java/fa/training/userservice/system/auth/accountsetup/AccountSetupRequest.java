package fa.training.userservice.system.auth.accountsetup;

import jakarta.validation.constraints.NotBlank;

public record AccountSetupRequest(
        @NotBlank(message = "Token is required")
        String token,

        @NotBlank(message = "Password is required")
        String password,

        @NotBlank(message = "Password confirmation is required")
        String confirmPassword
) {
}
