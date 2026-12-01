package fa.training.notificationservice.messaging;

import fa.training.notificationservice.config.NotificationEmailProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class EmailRetryPublisher {

    private final RabbitTemplate rabbitTemplate;
    private final NotificationEmailProperties properties;

    public void publish(EmailRequested request, int tier) {
        rabbitTemplate.convertAndSend("", properties.retryQueue(tier), request);
    }
}
