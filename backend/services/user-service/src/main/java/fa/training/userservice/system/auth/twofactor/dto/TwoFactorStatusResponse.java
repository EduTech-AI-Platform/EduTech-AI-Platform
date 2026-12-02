package fa.training.userservice.system.auth.twofactor.dto;

public record TwoFactorStatusResponse(
    boolean enabled,
    int remainingBackupCodes
) {}
