package fa.training.attemptservice.service.impl;

import fa.training.attemptservice.domain.AnomalySignal;
import fa.training.attemptservice.domain.ExamAttemptDecision;
import fa.training.attemptservice.client.AttemptClient;
import fa.training.attemptservice.dto.request.ExamAttemptDecisionRequest;
import fa.training.attemptservice.dto.response.ExamAttemptDecisionResponse;
import fa.training.attemptservice.enums.AnomalyReviewStatus;
import fa.training.attemptservice.enums.MonitoringPermission;
import fa.training.attemptservice.exception.ResourceNotFoundException;
import fa.training.attemptservice.exception.AttemptServiceUnavailableException;
import fa.training.attemptservice.repository.AnomalySignalRepository;
import fa.training.attemptservice.repository.ExamAttemptDecisionRepository;
import fa.training.attemptservice.service.ExamAttemptDecisionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ExamAttemptDecisionServiceImpl implements ExamAttemptDecisionService {
    private final ExamAttemptDecisionRepository decisionRepository;
    private final AnomalySignalRepository signalRepository;
    private final AttemptClient attemptClient;

    @Override
    @Transactional
    public ExamAttemptDecisionResponse create(
            Long attemptId, ExamAttemptDecisionRequest request, UUID userId
    ) {
        AttemptClient.AttemptInfo attempt = attemptClient.getAttempt(attemptId);
        if (!attemptId.equals(attempt.id())) {
            throw new AttemptServiceUnavailableException(
                    "Attempt service returned an attempt with a different id");
        }

        List<UUID> signalIds = request.signalIds().stream().distinct().toList();
        if (signalIds.size() != request.signalIds().size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Signal IDs must be unique");
        }

        List<AnomalySignal> signals = signalRepository.findAllById(signalIds);
        if (signals.size() != signalIds.size()) {
            throw new ResourceNotFoundException("One or more anomaly signals not found");
        }
        for (AnomalySignal signal : signals) {
            if (!attemptId.equals(signal.getMonitoring().getAttemptId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "All anomaly signals must belong to the requested attempt");
            }
            if (signal.getReviewStatus() != AnomalyReviewStatus.REVIEWED) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Decision evidence must contain only reviewed anomaly signals");
            }
            if (!signalRepository.existsByIdAndMonitoring_Config_Permissions_UserIdAndMonitoring_Config_Permissions_Permission(
                    signal.getId(), userId, MonitoringPermission.DECIDE)) {
                throw new ResourceNotFoundException("One or more anomaly signals not found");
            }
        }

        String reason = request.reason().trim();
        ExamAttemptDecision decision = ExamAttemptDecision.builder()
                .attemptId(attemptId)
                .decisionType(request.decisionType())
                .reason(reason)
                .decisionDetails(request.decisionDetails())
                .decidedBy(userId)
                .decidedAt(OffsetDateTime.now())
                .signals(new LinkedHashSet<>(signals))
                .build();
        ExamAttemptDecision saved = decisionRepository.save(decision);

        return new ExamAttemptDecisionResponse(saved.getId(), saved.getAttemptId(), saved.getDecisionType(),
                saved.getReason(), saved.getDecisionDetails(), saved.getDecidedBy(), saved.getDecidedAt(),
                saved.getSignals().stream().map(AnomalySignal::getId).toList());
    }
}
