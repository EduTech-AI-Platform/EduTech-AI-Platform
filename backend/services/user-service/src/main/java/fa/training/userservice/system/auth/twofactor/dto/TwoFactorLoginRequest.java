package fa.training.userservice.system.auth.twofactor.dto;

import jakarta.validation.constraints.NotBlank;

public record TwoFactorLoginRequest(
    @NotBlank(message = "Two-factor token must not be blank")
    String twoFactorToken,

    @NotBlank(message = "Code must not be blank")
    String code
) {}
