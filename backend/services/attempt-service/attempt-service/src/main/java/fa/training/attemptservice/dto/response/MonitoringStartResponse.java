package fa.training.attemptservice.dto.response;

import java.time.OffsetDateTime;
import java.util.UUID;

public record MonitoringStartResponse(
        UUID monitoringId,
        Long attemptId,
        UUID configId,
        String status,
        OffsetDateTime noticeDisplayedAt,
        OffsetDateTime startedAt
) {}
