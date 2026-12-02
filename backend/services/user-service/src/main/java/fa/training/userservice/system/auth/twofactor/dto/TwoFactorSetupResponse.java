package fa.training.userservice.system.auth.twofactor.dto;

public record TwoFactorSetupResponse(
    String secret,
    String qrCodeImage
) {}
