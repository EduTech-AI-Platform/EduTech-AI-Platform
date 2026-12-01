package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.config.GradingClientProperties;
import fa.training.assessmentservice.domain.AttemptGradingOutbox;
import fa.training.assessmentservice.enums.GradingDispatchStatus;
import fa.training.assessmentservice.exception.GradingClientException;
import fa.training.assessmentservice.exception.GradingPayloadException;
import fa.training.assessmentservice.repository.AttemptGradingOutboxRepository;
import fa.training.assessmentservice.service.AttemptGradingDispatch;
import fa.training.assessmentservice.service.GradingClient;
import fa.training.exam.contract.grading.v1.GradeAttemptResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AttemptGradingDispatchImpl implements AttemptGradingDispatch {
    private static final int MAX_ERROR_LENGTH = 500;

    private final AttemptGradingOutboxRepository outbox;
    private final AttemptGradingPayloadFactory payloads;
    private final GradingClient client;
    private final GradingClientProperties properties;
    private final Clock clock;
    private final TransactionTemplate transaction;

    @Override
    public int dispatchDue() {
        List<UUID> due = outbox.findDueIds(GradingDispatchStatus.PENDING, clock.instant(),
                PageRequest.of(0, properties.batchSize()));
        int sent = 0;
        for (UUID attemptId : due) {
            if (dispatchOne(attemptId)) {
                sent++;
            }
        }
        return sent;
    }

    private boolean dispatchOne(UUID attemptId) {
        try {
            GradeAttemptResponse response = client.gradeAttempt(payloads.build(attemptId));
            record(attemptId, true, true, null);
            log.info("Attempt {} graded: {} of {} auto points, {} question(s) left for manual grading{}",
                    attemptId, response.getAutoScore(), response.getMaxAutoScore(), response.getPendingManualCount(),
                    response.getAlreadyGraded() ? " (grade already existed)" : "");
            return true;
        } catch (GradingClientException ex) {
            record(attemptId, false, ex.isRetryable(), ex.getMessage());
        } catch (GradingPayloadException ex) {
            record(attemptId, false, false, ex.getMessage());
        } catch (RuntimeException ex) {
            record(attemptId, false, true, ex.toString());
        }
        return false;
    }

    private void record(UUID attemptId, boolean success, boolean retryable, String error) {
        try {
            transaction.executeWithoutResult(status -> outbox.findById(attemptId)
                    .ifPresent(row -> update(row, success, retryable, error)));
        } catch (OptimisticLockingFailureException concurrentUpdate) {
            log.debug("Another instance already updated the grading outbox of attempt {}", attemptId);
        }
    }

    private void update(AttemptGradingOutbox row, boolean success, boolean retryable, String error) {
        Instant now = clock.instant();
        row.setAttempts(row.getAttempts() + 1);
        if (success) {
            row.setStatus(GradingDispatchStatus.SENT);
            row.setSentAt(now);
            row.setLastError(null);
            return;
        }
        row.setLastError(error == null ? null : error.substring(0, Math.min(error.length(), MAX_ERROR_LENGTH)));
        if (retryable) {
            row.setNextAttemptAt(now.plus(backoff(row.getAttempts())));
            log.warn("Cannot send attempt {} to grading ({}); will retry at {}", row.getAttemptId(), error, row.getNextAttemptAt());
        } else {
            row.setStatus(GradingDispatchStatus.FAILED);
            log.error("Attempt {} cannot be graded automatically and needs attention: {}", row.getAttemptId(), error);
        }
    }

    private Duration backoff(int attempts) {
        long factor = 1L << Math.min(attempts - 1, 20);
        Duration delay = properties.retryBase().multipliedBy(factor);
        return delay.compareTo(properties.retryMax()) > 0 ? properties.retryMax() : delay;
    }
}
