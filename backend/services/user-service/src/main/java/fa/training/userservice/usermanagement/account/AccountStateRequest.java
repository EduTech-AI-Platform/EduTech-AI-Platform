package fa.training.userservice.usermanagement.account;

import fa.training.userservice.usermanagement.rbac.user.UserStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record AccountStateRequest(@NotNull UserStatus expectedStatus,
                                  @NotBlank @Size(max = 500) String reason) {}
