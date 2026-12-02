package fa.training.userservice.system.auth.twofactor.dto;

import jakarta.validation.constraints.NotBlank;

public record TwoFactorVerifyRequest(
    @NotBlank(message = "Code must not be blank")
    String code
) {}
