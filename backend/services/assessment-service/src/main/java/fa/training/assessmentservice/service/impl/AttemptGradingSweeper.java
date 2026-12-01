package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.service.AttemptGradingDispatch;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(prefix = "app.grading", name = "dispatch-enabled", havingValue = "true", matchIfMissing = true)
public class AttemptGradingSweeper {
    private final AttemptGradingDispatch dispatch;

    @Scheduled(fixedDelayString = "${app.grading.dispatch-interval:PT10S}")
    public void sweep() {
        int sent = dispatch.dispatchDue();
        if (sent > 0) {
            log.info("Sent {} finalized attempt(s) to grading", sent);
        }
    }
}
