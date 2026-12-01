package fa.training.notificationservice.service.impl;

import fa.training.notificationservice.config.NotificationEmailProperties;
import fa.training.notificationservice.dto.DispatchResult;
import fa.training.notificationservice.dto.Email;
import fa.training.notificationservice.dto.EmailAttemptDTO;
import fa.training.notificationservice.dto.RegisterEmailAttemptCommand;
import fa.training.notificationservice.enums.KindMailFailure;
import fa.training.notificationservice.exception.EmailTemplateException;
import fa.training.notificationservice.messaging.EmailRequested;
import fa.training.notificationservice.service.EmailAttemptService;
import fa.training.notificationservice.service.EmailDispatchService;
import fa.training.notificationservice.service.EmailService;
import fa.training.notificationservice.service.EmailTemplateRenderer;
import fa.training.notificationservice.service.MailFailureClassifier;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.mail.MailException;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class EmailDispatchServiceImpl implements EmailDispatchService {

    private final EmailAttemptService attemptService;
    private final EmailTemplateRenderer renderer;
    private final EmailService emailService;
    private final MailFailureClassifier classifier;
    private final NotificationEmailProperties properties;

    @Override
    public DispatchResult dispatch(EmailRequested request) {
        EmailAttemptDTO attempt = attemptService.register(new RegisterEmailAttemptCommand(
                request.messageId(), request.recipient(),
                request.templateKey(), request.templateVersion(), request.contextRef()));
        UUID id = attempt.id();

        if (!attemptService.claim(id, properties.sendingTimeout())) {
            return whenNotClaimed(id, request);
        }

        int attemptNumber = attemptService.get(id).attemptCount();

        Email email;
        try {
            email = renderer.render(request.templateKey(), request.templateVersion(),
                    request.recipient(), request.variables());
        } catch (EmailTemplateException | IllegalArgumentException ex) {
            log.warn("Email {} cannot be rendered: {}", request.messageId(), ex.getMessage());
            attemptService.markFailed(id, ex.getMessage());
            return DispatchResult.failed();
        }

        try {
            emailService.send(email);
        } catch (MailException ex) {
            return whenSendFailed(id, request, attemptNumber, ex);
        }

        if (!attemptService.markSent(id)) {
            log.warn("Email {} was sent but its record was no longer in SENDING state", request.messageId());
        }
        log.info("Email {} sent on attempt {}", request.messageId(), attemptNumber);
        return DispatchResult.sent();
    }

    private DispatchResult whenSendFailed(UUID id, EmailRequested request, int attemptNumber, MailException ex) {
        String error = classifier.describe(ex);
        boolean permanent = classifier.classify(ex) == KindMailFailure.PERMANENT;
        boolean retriesLeft = attemptNumber <= properties.retryDelays().size();

        if (permanent || !retriesLeft) {
            log.warn("Email {} failed for good on attempt {}: {}", request.messageId(), attemptNumber, error);
            attemptService.markFailed(id, error);
            return DispatchResult.failed();
        }

        log.warn("Email {} failed on attempt {}, will retry: {}", request.messageId(), attemptNumber, error);
        attemptService.markForRetry(id, error);
        return DispatchResult.retry(attemptNumber);
    }

    private DispatchResult whenNotClaimed(UUID id, EmailRequested request) {
        EmailAttemptDTO current = attemptService.get(id);
        return switch (current.status()) {
            case SENT, FAILED -> {
                log.info("Email {} already {}, skipping duplicate", request.messageId(), current.status());
                yield DispatchResult.duplicate();
            }
            default -> {
                log.info("Email {} is being handled elsewhere, checking again later", request.messageId());
                yield DispatchResult.retry(1);
            }
        };
    }
}
