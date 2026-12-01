package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.service.AttemptService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class AttemptExpirySweeper {

    private final AttemptService attempts;

    @Scheduled(fixedDelayString = "${app.attempt.sweep-interval:PT1M}")
    public void sweep() {
        int finalized = attempts.finalizeExpired();
        if (finalized > 0) {
            log.info("Finalized {} attempts that passed their deadline", finalized);
        }
    }
}
