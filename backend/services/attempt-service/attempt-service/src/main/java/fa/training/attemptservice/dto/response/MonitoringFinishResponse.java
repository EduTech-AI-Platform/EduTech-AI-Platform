package fa.training.attemptservice.dto.response;

import java.time.OffsetDateTime;
import java.util.UUID;

public record MonitoringFinishResponse(
        UUID monitoringId,
        String status,
        OffsetDateTime startedAt,
        OffsetDateTime endedAt
) {}
