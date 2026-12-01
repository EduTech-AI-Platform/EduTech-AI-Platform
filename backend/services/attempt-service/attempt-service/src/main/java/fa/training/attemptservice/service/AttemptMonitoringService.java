package fa.training.attemptservice.service;

import fa.training.attemptservice.dto.request.MonitoringStartRequest;
import fa.training.attemptservice.dto.response.MonitoringStartResponse;
import fa.training.attemptservice.dto.response.MonitoringFinishResponse;

import java.util.UUID;

public interface AttemptMonitoringService {
    MonitoringStartResponse start(Long attemptId, MonitoringStartRequest request);

    MonitoringFinishResponse finish(UUID monitoringId);
}
