package fa.training.attemptservice.service.impl;

import fa.training.attemptservice.client.AttemptClient;
import fa.training.attemptservice.dto.request.MonitoringStartRequest;
import fa.training.attemptservice.dto.response.MonitoringStartResponse;
import fa.training.attemptservice.dto.response.MonitoringFinishResponse;
import fa.training.attemptservice.exception.BadRequestException;
import fa.training.attemptservice.exception.AttemptServiceUnavailableException;
import fa.training.attemptservice.service.AttemptMonitoringService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AttemptMonitoringServiceImpl implements AttemptMonitoringService {

    private final AttemptClient attemptClient;
    private final AttemptMonitoringPersistenceService persistenceService;

    @Override
    public MonitoringStartResponse start(Long attemptId, MonitoringStartRequest request) {
        var existing = persistenceService.findExisting(attemptId);
        if (existing.isPresent()) return existing.get();

        AttemptClient.AttemptInfo attempt = attemptClient.getAttempt(attemptId);
        if (!attemptId.equals(attempt.id())) {
            throw new AttemptServiceUnavailableException(
                    "Attempt service returned an attempt with a different id"
            );
        }
        if (!"IN_PROGRESS".equalsIgnoreCase(attempt.status())) {
            throw new BadRequestException("Monitoring can only start for an attempt in progress");
        }

        return persistenceService.start(attempt, request);
    }

    @Override
    public MonitoringFinishResponse finish(UUID monitoringId) {
        return persistenceService.finish(monitoringId);
    }
}
