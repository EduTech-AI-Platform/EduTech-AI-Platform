package fa.training.attemptservice.dto.response;

import com.fasterxml.jackson.databind.JsonNode;
import fa.training.attemptservice.enums.ExamDecisionType;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record ExamAttemptDecisionResponse(
        UUID id,
        Long attemptId,
        ExamDecisionType decisionType,
        String reason,
        JsonNode decisionDetails,
        UUID decidedBy,
        OffsetDateTime decidedAt,
        List<UUID> signalIds
) {}
