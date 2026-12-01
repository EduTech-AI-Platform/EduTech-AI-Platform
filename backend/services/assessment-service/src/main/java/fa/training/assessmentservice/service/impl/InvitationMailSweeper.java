package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.service.InvitationMailDispatch;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(prefix = "app.invitations.mail", name = "enabled", havingValue = "true", matchIfMissing = true)
public class InvitationMailSweeper {
    private final InvitationMailDispatch dispatch;

    @Scheduled(fixedDelayString = "${app.invitations.mail.interval:PT5S}")
    public void sweep() {
        int queued = dispatch.dispatchDue();
        if (queued > 0) {
            log.info("Queued {} invitation mail(s)", queued);
        }
    }
}
