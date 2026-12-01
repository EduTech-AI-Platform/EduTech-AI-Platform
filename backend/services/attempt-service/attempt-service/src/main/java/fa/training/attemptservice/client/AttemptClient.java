package fa.training.attemptservice.client;

import java.util.UUID;

public interface AttemptClient {
    AttemptInfo getAttempt(Long attemptId);

    record AttemptInfo(Long id, UUID assessmentId, String status) {}
}
