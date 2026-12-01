package fa.training.attemptservice.service;

import fa.training.attemptservice.dto.request.ActivityEventRequest;
import fa.training.attemptservice.dto.response.ActivityEventResponse;

import java.util.UUID;

public interface ActivityEventService {
    ActivityEventResponse ingest(UUID monitoringId, ActivityEventRequest request);
}
