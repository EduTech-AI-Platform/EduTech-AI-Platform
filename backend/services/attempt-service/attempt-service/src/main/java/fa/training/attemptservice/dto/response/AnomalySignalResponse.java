package fa.training.attemptservice.dto.response;

import com.fasterxml.jackson.databind.JsonNode;
import fa.training.attemptservice.enums.AnomalyReviewStatus;
import fa.training.attemptservice.enums.AnomalyType;
import fa.training.attemptservice.enums.AnomalyReviewResult;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record AnomalySignalResponse(
        UUID id,
        UUID monitoringId,
        Long attemptId,
        AnomalyType anomalyType,
        Long questionId,
        OffsetDateTime occurredAt,
        OffsetDateTime detectedAt,
        String detectionReason,
        AnomalyReviewStatus reviewStatus,
        OffsetDateTime reviewDueAt,
        LocalDateTime createdAt
) {
    public record Detail(
            UUID id,
            UUID monitoringId,
            Long attemptId,
            UUID ruleId,
            UUID sourceEventId,
            Long questionId,
            AnomalyType anomalyType,
            String detectionKey,
            OffsetDateTime occurredAt,
            OffsetDateTime detectedAt,
            String detectionReason,
            JsonNode appliedRuleSnapshot,
            JsonNode dataLimitations,
            AnomalyReviewStatus reviewStatus,
            AnomalyReviewResult currentReviewResult,
            String currentReviewReason,
            UUID reviewerId,
            OffsetDateTime reviewStartedAt,
            OffsetDateTime reviewedAt,
            OffsetDateTime reviewDueAt,
            LocalDateTime createdAt,
            List<Evidence> evidence,
            List<History> history
    ) {}

    public record Evidence(
            UUID id,
            String evidenceType,
            JsonNode evidenceSnapshot,
            OffsetDateTime recordedAt,
            LocalDateTime createdAt
    ) {}

    public record History(
            UUID id,
            String action,
            JsonNode changeDetails,
            LocalDateTime createdAt,
            UUID createdBy
    ) {}
}
