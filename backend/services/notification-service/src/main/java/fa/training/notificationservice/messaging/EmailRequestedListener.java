package fa.training.notificationservice.messaging;

import fa.training.notificationservice.dto.DispatchResult;
import fa.training.notificationservice.enums.EmailDispatchStatus;
import fa.training.notificationservice.service.EmailDispatchService;
import lombok.RequiredArgsConstructor;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class EmailRequestedListener {

    private final EmailDispatchService dispatcher;
    private final EmailRetryPublisher retryPublisher;

    @RabbitListener(queues = "${app.notification.email.queue:notification.email.requested}")
    public void handle(EmailRequested request) {
        DispatchResult result = dispatcher.dispatch(request);
        if (result.status() == EmailDispatchStatus.RETRY) {
            retryPublisher.publish(request, result.retryTier());
        }
    }
}
