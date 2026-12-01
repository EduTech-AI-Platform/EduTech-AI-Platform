package fa.training.notificationservice.service;

import fa.training.notificationservice.domain.EmailAttempt;
import fa.training.notificationservice.dto.EmailAttemptDTO;
import fa.training.notificationservice.dto.RegisterEmailAttemptCommand;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

public interface EmailAttemptService {

    EmailAttemptDTO register(RegisterEmailAttemptCommand command);
    boolean claim(UUID id, Duration sendingTimeout);
    boolean markSent(UUID id);
    boolean markForRetry(UUID id, String error);
    boolean markFailed(UUID id, String error);
    EmailAttemptDTO get(UUID id);
}
