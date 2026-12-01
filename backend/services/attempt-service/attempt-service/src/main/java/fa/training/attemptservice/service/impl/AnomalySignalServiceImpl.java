package fa.training.attemptservice.service.impl;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import fa.training.attemptservice.domain.AnomalyEvidence;
import fa.training.attemptservice.domain.AnomalyHistory;
import fa.training.attemptservice.domain.AnomalySignal;
import fa.training.attemptservice.dto.response.AnomalySignalResponse;
import fa.training.attemptservice.enums.MonitoringPermission;
import fa.training.attemptservice.enums.AnomalyHistoryAction;
import fa.training.attemptservice.enums.AnomalyReviewStatus;
import fa.training.attemptservice.enums.AnomalyReviewResult;
import fa.training.attemptservice.exception.ResourceNotFoundException;
import fa.training.attemptservice.repository.AnomalyEvidenceRepository;
import fa.training.attemptservice.repository.AnomalyHistoryRepository;
import fa.training.attemptservice.repository.AnomalySignalRepository;
import fa.training.attemptservice.service.AnomalySignalService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;
import java.time.OffsetDateTime;

@Service
@RequiredArgsConstructor
public class AnomalySignalServiceImpl implements AnomalySignalService {
    private static final List<MonitoringPermission> READ_PERMISSIONS =
            List.of(MonitoringPermission.VIEW, MonitoringPermission.REVIEW, MonitoringPermission.DECIDE);

    private final AnomalySignalRepository signalRepository;
    private final AnomalyEvidenceRepository evidenceRepository;
    private final AnomalyHistoryRepository historyRepository;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional(readOnly = true)
    public Page<AnomalySignalResponse> getAllVisible(UUID userId, Pageable pageable) {
        return signalRepository
                .findDistinctByMonitoring_Config_Permissions_UserIdAndMonitoring_Config_Permissions_PermissionIn(
                        userId, READ_PERMISSIONS, pageable)
                .map(this::toResponse);
    }

    @Override
    @Transactional(readOnly = true)
    public AnomalySignalResponse.Detail getVisibleById(UUID id, UUID userId) {
        AnomalySignal signal = signalRepository
                .findDistinctByIdAndMonitoring_Config_Permissions_UserIdAndMonitoring_Config_Permissions_PermissionIn(
                        id, userId, READ_PERMISSIONS)
                .orElseThrow(() -> new ResourceNotFoundException("Anomaly signal not found"));

        List<AnomalySignalResponse.Evidence> evidence = evidenceRepository
                .findAllBySignal_IdOrderByRecordedAtAsc(id).stream()
                .map(this::toEvidence)
                .toList();
        List<AnomalySignalResponse.History> history = historyRepository
                .findAllBySignal_IdOrderByCreatedAtAsc(id).stream()
                .map(this::toHistory)
                .toList();

        return new AnomalySignalResponse.Detail(
                signal.getId(), signal.getMonitoring().getId(), signal.getMonitoring().getAttemptId(),
                signal.getRule().getId(),
                signal.getSourceEvent() == null ? null : signal.getSourceEvent().getId(),
                signal.getQuestionId(), signal.getAnomalyType(), signal.getDetectionKey(),
                signal.getOccurredAt(), signal.getDetectedAt(), signal.getDetectionReason(),
                signal.getAppliedRuleSnapshot(), signal.getDataLimitations(), signal.getReviewStatus(),
                signal.getCurrentReviewResult(), signal.getCurrentReviewReason(), signal.getReviewerId(),
                signal.getReviewStartedAt(), signal.getReviewedAt(), signal.getReviewDueAt(),
                signal.getCreatedAt(), evidence, history);
    }

    @Override
    @Transactional
    public AnomalySignalResponse.Detail startReview(UUID id, UUID userId) {
        AnomalySignal signal = signalRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Anomaly signal not found"));
        if (!signalRepository.existsByIdAndMonitoring_Config_Permissions_UserIdAndMonitoring_Config_Permissions_Permission(
                id, userId, MonitoringPermission.REVIEW)) {
            throw new ResourceNotFoundException("Anomaly signal not found");
        }

        if (signal.getReviewStatus() == AnomalyReviewStatus.IN_REVIEW) {
            return getVisibleById(id, userId);
        }
        if (signal.getReviewStatus() != AnomalyReviewStatus.PENDING_REVIEW) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Only signals pending review can be started");
        }

        signal.setReviewStatus(AnomalyReviewStatus.IN_REVIEW);
        signal.setReviewerId(userId);
        signal.setReviewStartedAt(OffsetDateTime.now());
        signal.setReviewedAt(null);
        signal.setCurrentReviewResult(null);
        signal.setCurrentReviewReason(null);
        signalRepository.save(signal);

        ObjectNode details = objectMapper.createObjectNode();
        details.put("fromStatus", AnomalyReviewStatus.PENDING_REVIEW.name());
        details.put("toStatus", AnomalyReviewStatus.IN_REVIEW.name());
        historyRepository.save(AnomalyHistory.builder()
                .signal(signal)
                .action(AnomalyHistoryAction.REVIEW_STARTED)
                .changeDetails(details)
                .createdBy(userId)
                .build());

        return getVisibleById(id, userId);
    }

    @Override
    @Transactional
    public AnomalySignalResponse.Detail addNote(UUID id, String note, UUID userId) {
        AnomalySignal signal = signalRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Anomaly signal not found"));
        if (!signalRepository.existsByIdAndMonitoring_Config_Permissions_UserIdAndMonitoring_Config_Permissions_Permission(
                id, userId, MonitoringPermission.REVIEW)) {
            throw new ResourceNotFoundException("Anomaly signal not found");
        }
        if (signal.getReviewStatus() != AnomalyReviewStatus.IN_REVIEW) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Notes can only be added while the signal is in review");
        }

        ObjectNode details = objectMapper.createObjectNode();
        details.put("note", note.trim());
        historyRepository.save(AnomalyHistory.builder()
                .signal(signal)
                .action(AnomalyHistoryAction.NOTE_ADDED)
                .changeDetails(details)
                .createdBy(userId)
                .build());

        return getVisibleById(id, userId);
    }

    @Override
    @Transactional
    public AnomalySignalResponse.Detail completeReview(
            UUID id, AnomalyReviewResult result, String reason, UUID userId
    ) {
        AnomalySignal signal = signalRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Anomaly signal not found"));
        if (!signalRepository.existsByIdAndMonitoring_Config_Permissions_UserIdAndMonitoring_Config_Permissions_Permission(
                id, userId, MonitoringPermission.REVIEW)) {
            throw new ResourceNotFoundException("Anomaly signal not found");
        }
        if (signal.getReviewStatus() != AnomalyReviewStatus.IN_REVIEW) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Only signals in review can be completed");
        }

        String normalizedReason = reason.trim();
        OffsetDateTime reviewedAt = OffsetDateTime.now();
        signal.setReviewStatus(AnomalyReviewStatus.REVIEWED);
        signal.setCurrentReviewResult(result);
        signal.setCurrentReviewReason(normalizedReason);
        signal.setReviewerId(userId);
        signal.setReviewedAt(reviewedAt);
        signalRepository.save(signal);

        ObjectNode details = objectMapper.createObjectNode();
        details.put("fromStatus", AnomalyReviewStatus.IN_REVIEW.name());
        details.put("toStatus", AnomalyReviewStatus.REVIEWED.name());
        details.put("result", result.name());
        details.put("reason", normalizedReason);
        historyRepository.save(AnomalyHistory.builder()
                .signal(signal)
                .action(AnomalyHistoryAction.REVIEW_COMPLETED)
                .changeDetails(details)
                .createdBy(userId)
                .build());
        return getVisibleById(id, userId);
    }

    @Override
    @Transactional
    public AnomalySignalResponse.Detail reopen(UUID id, String reason, UUID userId) {
        AnomalySignal signal = signalRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Anomaly signal not found"));
        if (!signalRepository.existsByIdAndMonitoring_Config_Permissions_UserIdAndMonitoring_Config_Permissions_Permission(
                id, userId, MonitoringPermission.REVIEW)) {
            throw new ResourceNotFoundException("Anomaly signal not found");
        }
        if (signal.getReviewStatus() != AnomalyReviewStatus.REVIEWED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Only reviewed signals can be reopened");
        }

        String normalizedReason = reason.trim();
        ObjectNode details = objectMapper.createObjectNode();
        details.put("fromStatus", AnomalyReviewStatus.REVIEWED.name());
        details.put("toStatus", AnomalyReviewStatus.IN_REVIEW.name());
        if (signal.getCurrentReviewResult() == null) {
            details.putNull("previousResult");
        } else {
            details.put("previousResult", signal.getCurrentReviewResult().name());
        }
        if (signal.getCurrentReviewReason() == null) {
            details.putNull("previousReviewReason");
        } else {
            details.put("previousReviewReason", signal.getCurrentReviewReason());
        }
        details.put("reopenReason", normalizedReason);

        signal.setReviewStatus(AnomalyReviewStatus.IN_REVIEW);
        signal.setCurrentReviewResult(null);
        signal.setCurrentReviewReason(null);
        signal.setReviewerId(userId);
        signal.setReviewStartedAt(OffsetDateTime.now());
        signal.setReviewedAt(null);
        signalRepository.save(signal);

        historyRepository.save(AnomalyHistory.builder()
                .signal(signal)
                .action(AnomalyHistoryAction.REVIEW_REOPENED)
                .changeDetails(details)
                .createdBy(userId)
                .build());
        return getVisibleById(id, userId);
    }

    private AnomalySignalResponse toResponse(AnomalySignal signal) {
        return new AnomalySignalResponse(
                signal.getId(), signal.getMonitoring().getId(), signal.getMonitoring().getAttemptId(),
                signal.getAnomalyType(), signal.getQuestionId(), signal.getOccurredAt(),
                signal.getDetectedAt(), signal.getDetectionReason(), signal.getReviewStatus(),
                signal.getReviewDueAt(), signal.getCreatedAt());
    }

    private AnomalySignalResponse.Evidence toEvidence(AnomalyEvidence evidence) {
        return new AnomalySignalResponse.Evidence(evidence.getId(), evidence.getEvidenceType(),
                evidence.getEvidenceSnapshot(), evidence.getRecordedAt(), evidence.getCreatedAt());
    }

    private AnomalySignalResponse.History toHistory(AnomalyHistory history) {
        return new AnomalySignalResponse.History(history.getId(), history.getAction().name(),
                history.getChangeDetails(), history.getCreatedAt(), history.getCreatedBy());
    }
}
