package fa.training.attemptservice.service.impl;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import fa.training.attemptservice.domain.AnomalyEvidence;
import fa.training.attemptservice.domain.AnomalyHistory;
import fa.training.attemptservice.domain.AnomalySignal;
import fa.training.attemptservice.domain.AttemptMonitoring;
import fa.training.attemptservice.domain.ExamActivityEvent;
import fa.training.attemptservice.domain.MonitoringRule;
import fa.training.attemptservice.dto.request.ActivityEventRequest;
import fa.training.attemptservice.dto.response.ActivityEventResponse;
import fa.training.attemptservice.enums.ActivityEventType;
import fa.training.attemptservice.enums.AnomalyHistoryAction;
import fa.training.attemptservice.enums.AnomalyReviewStatus;
import fa.training.attemptservice.enums.AnomalyType;
import fa.training.attemptservice.exception.BadRequestException;
import fa.training.attemptservice.exception.ResourceNotFoundException;
import fa.training.attemptservice.repository.AnomalyEvidenceRepository;
import fa.training.attemptservice.repository.AnomalyHistoryRepository;
import fa.training.attemptservice.repository.AnomalySignalRepository;
import fa.training.attemptservice.repository.AttemptMonitoringRepository;
import fa.training.attemptservice.repository.ExamActivityEventRepository;
import fa.training.attemptservice.service.ActivityEventService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ActivityEventServiceImpl implements ActivityEventService {

    private final AttemptMonitoringRepository monitoringRepository;
    private final ExamActivityEventRepository eventRepository;
    private final AnomalySignalRepository signalRepository;
    private final AnomalyEvidenceRepository evidenceRepository;
    private final AnomalyHistoryRepository historyRepository;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional
    public ActivityEventResponse ingest(UUID monitoringId, ActivityEventRequest request) {
        AttemptMonitoring monitoring = monitoringRepository.findByIdForUpdate(monitoringId)
                .orElseThrow(() -> new ResourceNotFoundException("Monitoring", "id", monitoringId));

        var existing = eventRepository.findByMonitoring_IdAndEventKey(monitoringId, request.getEventKey());
        if (existing.isPresent()) {
            return response(existing.get(), true, signalRepository.findAllBySourceEvent_Id(existing.get().getId()));
        }

        validateEvent(monitoring, request);

        OffsetDateTime receivedAt = OffsetDateTime.now();
        ExamActivityEvent event = ExamActivityEvent.builder()
                .monitoring(monitoring)
                .eventKey(request.getEventKey())
                .eventType(request.getEventType())
                .questionId(request.getQuestionId())
                .occurredAt(request.getOccurredAt())
                .receivedAt(receivedAt)
                .payload(request.getPayload())
                .dataReliable(request.getDataReliable())
                .dataLimitationReason(normalize(request.getDataLimitationReason()))
                .build();
        event = eventRepository.saveAndFlush(event);

        if (!Boolean.TRUE.equals(event.getDataReliable())
                || event.getEventType() == ActivityEventType.DATA_GAP) {
            recordDataLimitation(monitoring, event);
        }

        List<ActivityEventResponse.SignalCreatedResponse> createdSignals = detectSignals(monitoring, event);
        return new ActivityEventResponse(event.getId(), event.getEventKey(), false, createdSignals);
    }

    private void validateEvent(AttemptMonitoring monitoring, ActivityEventRequest request) {
        if (monitoring.getEndedAt() != null) {
            throw new BadRequestException("Cannot accept new events after monitoring has ended");
        }
        if (request.getOccurredAt().isBefore(monitoring.getStartedAt())) {
            throw new BadRequestException("occurredAt cannot be before monitoring startedAt");
        }
        if (!Boolean.TRUE.equals(request.getDataReliable())
                && (request.getDataLimitationReason() == null
                || request.getDataLimitationReason().isBlank())) {
            throw new BadRequestException(
                    "dataLimitationReason is required when dataReliable is false"
            );
        }
        if (request.getEventType() == ActivityEventType.DATA_GAP
                && Boolean.TRUE.equals(request.getDataReliable())) {
            throw new BadRequestException("DATA_GAP events must be marked dataReliable=false");
        }
    }

    private List<ActivityEventResponse.SignalCreatedResponse> detectSignals(
            AttemptMonitoring monitoring,
            ExamActivityEvent triggeringEvent
    ) {
        List<ExamActivityEvent> events = eventRepository
                .findAllByMonitoring_IdOrderByOccurredAtAscReceivedAtAsc(monitoring.getId());
        List<ActivityEventResponse.SignalCreatedResponse> created = new ArrayList<>();

        for (MonitoringRule rule : monitoring.getConfig().getRules()) {
            if (!Boolean.TRUE.equals(rule.getEnabled()) || rule.getAnomalyType() != AnomalyType.TAB_SWITCH) {
                continue;
            }

            JsonNode parameters = rule.getParameters();
            Integer switchCountThreshold = positiveInt(parameters, "switchCountThreshold");
            Integer awayDurationThresholdSeconds = positiveInt(parameters, "awayDurationThresholdSeconds");
            int focusLostCount = 0;
            ExamActivityEvent openFocusLost = null;

            for (ExamActivityEvent event : events) {
                if (!Boolean.TRUE.equals(event.getDataReliable())
                        || event.getEventType() == ActivityEventType.DATA_GAP) {
                    openFocusLost = null;
                    continue;
                }

                if (event.getEventType() == ActivityEventType.FOCUS_LOST) {
                    focusLostCount++;
                    openFocusLost = event;
                    if (switchCountThreshold != null && focusLostCount == switchCountThreshold) {
                        String reason = "Focus loss count reached configured threshold: "
                                + focusLostCount + "/" + switchCountThreshold;
                        addSignal(monitoring, rule, event, reason, focusLostCount,
                                switchCountThreshold, null, null, created);
                    }
                } else if (event.getEventType() == ActivityEventType.FOCUS_GAINED && openFocusLost != null) {
                    long awaySeconds = Math.max(0, Duration.between(
                            openFocusLost.getOccurredAt(), event.getOccurredAt()).getSeconds());
                    if (awayDurationThresholdSeconds != null
                            && awaySeconds >= awayDurationThresholdSeconds) {
                        String reason = "Away duration reached configured threshold: "
                                + awaySeconds + "/" + awayDurationThresholdSeconds + " seconds";
                        addSignal(monitoring, rule, event, reason, null, null,
                                awaySeconds, awayDurationThresholdSeconds, created, openFocusLost);
                    }
                    openFocusLost = null;
                }
            }
        }
        return created;
    }

    private void addSignal(
            AttemptMonitoring monitoring,
            MonitoringRule rule,
            ExamActivityEvent trigger,
            String reason,
            Integer eventCount,
            Integer countThreshold,
            Long awaySeconds,
            Integer durationThreshold,
            List<ActivityEventResponse.SignalCreatedResponse> created
    ) {
        addSignal(monitoring, rule, trigger, reason, eventCount, countThreshold,
                awaySeconds, durationThreshold, created, null);
    }

    private void addSignal(
            AttemptMonitoring monitoring,
            MonitoringRule rule,
            ExamActivityEvent trigger,
            String reason,
            Integer eventCount,
            Integer countThreshold,
            Long awaySeconds,
            Integer durationThreshold,
            List<ActivityEventResponse.SignalCreatedResponse> created,
            ExamActivityEvent focusLostEvent
    ) {
        String detectionKey = trigger.getEventKey();
        if (signalRepository.existsByMonitoring_IdAndRule_IdAndDetectionKey(
                monitoring.getId(), rule.getId(), detectionKey)) {
            return;
        }

        OffsetDateTime detectedAt = OffsetDateTime.now();
        boolean reviewEnabled = Boolean.TRUE.equals(monitoring.getConfig().getReviewEnabled());
        AnomalySignal signal = AnomalySignal.builder()
                .monitoring(monitoring)
                .rule(rule)
                .sourceEvent(trigger)
                .questionId(trigger.getQuestionId())
                .anomalyType(rule.getAnomalyType())
                .detectionKey(detectionKey)
                .occurredAt(trigger.getOccurredAt())
                .detectedAt(detectedAt)
                .detectionReason(reason)
                .appliedRuleSnapshot(ruleSnapshot(rule))
                .dataLimitations(monitoring.getDataLimitations() == null
                        ? null : monitoring.getDataLimitations().deepCopy())
                .reviewStatus(reviewEnabled ? AnomalyReviewStatus.PENDING_REVIEW : null)
                .reviewDueAt(reviewEnabled && monitoring.getConfig().getReviewTimeLimitMinutes() != null
                        ? detectedAt.plusMinutes(monitoring.getConfig().getReviewTimeLimitMinutes()) : null)
                .build();
        signal = signalRepository.saveAndFlush(signal);

        evidenceRepository.save(AnomalyEvidence.builder()
                .signal(signal)
                .evidenceType("FOCUS_ACTIVITY_THRESHOLD")
                .evidenceSnapshot(evidenceSnapshot(trigger, focusLostEvent, reason,
                        eventCount, countThreshold, awaySeconds, durationThreshold))
                .recordedAt(detectedAt)
                .build());

        ObjectNode historyDetails = objectMapper.createObjectNode();
        historyDetails.put("sourceEventKey", trigger.getEventKey());
        historyDetails.put("detectionKey", detectionKey);
        historyRepository.save(AnomalyHistory.builder()
                .signal(signal)
                .action(AnomalyHistoryAction.CREATED)
                .changeDetails(historyDetails)
                .build());

        created.add(toSignalResponse(signal));
    }

    private JsonNode ruleSnapshot(MonitoringRule rule) {
        ObjectNode snapshot = objectMapper.createObjectNode();
        snapshot.put("ruleId", rule.getId().toString());
        snapshot.put("anomalyType", rule.getAnomalyType().name());
        snapshot.set("parameters", rule.getParameters() == null
                ? objectMapper.createObjectNode() : rule.getParameters().deepCopy());
        return snapshot;
    }

    private JsonNode evidenceSnapshot(
            ExamActivityEvent trigger,
            ExamActivityEvent focusLostEvent,
            String reason,
            Integer eventCount,
            Integer countThreshold,
            Long awaySeconds,
            Integer durationThreshold
    ) {
        ObjectNode snapshot = objectMapper.createObjectNode();
        snapshot.put("reason", reason);
        snapshot.set("triggerEvent", eventSnapshot(trigger));
        if (focusLostEvent != null) snapshot.set("focusLostEvent", eventSnapshot(focusLostEvent));
        if (eventCount != null) snapshot.put("focusLostCount", eventCount);
        if (countThreshold != null) snapshot.put("switchCountThreshold", countThreshold);
        if (awaySeconds != null) snapshot.put("awayDurationSeconds", awaySeconds);
        if (durationThreshold != null) snapshot.put("awayDurationThresholdSeconds", durationThreshold);
        return snapshot;
    }

    private ObjectNode eventSnapshot(ExamActivityEvent event) {
        ObjectNode snapshot = objectMapper.createObjectNode();
        snapshot.put("eventId", event.getId().toString());
        snapshot.put("eventKey", event.getEventKey());
        snapshot.put("eventType", event.getEventType().name());
        snapshot.put("occurredAt", event.getOccurredAt().toString());
        snapshot.put("dataReliable", Boolean.TRUE.equals(event.getDataReliable()));
        if (event.getDataLimitationReason() != null) {
            snapshot.put("dataLimitationReason", event.getDataLimitationReason());
        }
        if (event.getQuestionId() != null) snapshot.put("questionId", event.getQuestionId());
        if (event.getPayload() != null) snapshot.set("payload", event.getPayload().deepCopy());
        return snapshot;
    }

    private void recordDataLimitation(AttemptMonitoring monitoring, ExamActivityEvent event) {
        ArrayNode limitations;
        JsonNode current = monitoring.getDataLimitations();
        if (current == null) {
            limitations = objectMapper.createArrayNode();
        } else if (current.isArray()) {
            limitations = (ArrayNode) current.deepCopy();
        } else {
            limitations = objectMapper.createArrayNode().add(current.deepCopy());
        }
        ObjectNode limitation = limitations.addObject();
        limitation.put("eventKey", event.getEventKey());
        limitation.put("occurredAt", event.getOccurredAt().toString());
        limitation.put("reason", event.getDataLimitationReason() == null
                ? "DATA_GAP" : event.getDataLimitationReason());
        monitoring.setDataLimitations(limitations);
    }

    private Integer positiveInt(JsonNode parameters, String field) {
        if (parameters == null) return null;
        JsonNode value = parameters.get(field);
        if (value == null || !value.canConvertToInt() || value.intValue() < 1) return null;
        return value.intValue();
    }

    private String normalize(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private ActivityEventResponse response(
            ExamActivityEvent event,
            boolean duplicate,
            List<AnomalySignal> signals
    ) {
        return new ActivityEventResponse(
                event.getId(),
                event.getEventKey(),
                duplicate,
                signals.stream().map(this::toSignalResponse).toList()
        );
    }

    private ActivityEventResponse.SignalCreatedResponse toSignalResponse(AnomalySignal signal) {
        return new ActivityEventResponse.SignalCreatedResponse(
                signal.getId(),
                signal.getAnomalyType(),
                signal.getReviewStatus(),
                signal.getDetectionReason()
        );
    }
}
