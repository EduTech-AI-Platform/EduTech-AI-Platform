package fa.training.assessmentservice.service;

import java.time.Instant;
import java.util.UUID;

public interface GuestTokenClient {

    IssuedToken issue(Request request);

    record Request(UUID participantId, UUID assessmentId, int generation, Instant expiresAt) {
    }

    record IssuedToken(String accessToken, Instant expiresAt) {
    }
}
