package fa.training.userservice.usermanagement.rbac.user;

import lombok.Builder;
import lombok.Value;

import java.time.Instant;

@Value
@Builder
public class UserSessionDTO {
    Long id;
    Instant createdAt;
    Instant expiryDate;
    boolean isCurrent;
    String deviceInfo;
    String ipAddress;
}
