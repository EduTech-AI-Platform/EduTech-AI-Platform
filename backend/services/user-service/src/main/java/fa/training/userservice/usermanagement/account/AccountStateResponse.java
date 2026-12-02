package fa.training.userservice.usermanagement.account;

import fa.training.userservice.usermanagement.rbac.user.UserStatus;
import java.time.Instant;

public record AccountStateResponse(Long id, UserStatus status, boolean isActive, Instant accountSetupCompletedAt) {}
