package fa.training.userservice.system.auth.guest;

import java.time.Instant;

public record GuestTokenResponse(String accessToken, Instant expiresAt) {
}
