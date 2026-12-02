package fa.training.userservice.base.notification.presence;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserPresenceDTO {
    private Long userId;
    private String email;
    private String fullName;
    private String status;
    private Instant lastActiveAt;
    private Instant connectedAt;
}

