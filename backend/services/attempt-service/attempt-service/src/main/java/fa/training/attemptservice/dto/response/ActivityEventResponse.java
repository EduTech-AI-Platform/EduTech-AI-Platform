package fa.training.attemptservice.dto.response;

import fa.training.attemptservice.enums.AnomalyReviewStatus;
import fa.training.attemptservice.enums.AnomalyType;

import java.util.List;
import java.util.UUID;

public record ActivityEventResponse(
        UUID eventId,
        String eventKey,
        boolean duplicate,
        List<SignalCreatedResponse> signals
) {
    public record SignalCreatedResponse(
            UUID signalId,
            AnomalyType anomalyType,
            AnomalyReviewStatus reviewStatus,
            String reason
    ) {}
}
