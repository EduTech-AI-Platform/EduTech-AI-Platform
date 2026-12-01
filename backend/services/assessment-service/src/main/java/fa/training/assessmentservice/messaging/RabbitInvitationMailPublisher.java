package fa.training.assessmentservice.messaging;

import fa.training.assessmentservice.config.InvitationMailProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class RabbitInvitationMailPublisher implements InvitationMailPublisher {
    private final RabbitTemplate rabbit;
    private final InvitationMailProperties properties;

    @Override
    public void publish(EmailRequestedMessage message) {
        try {
            rabbit.invoke(operations -> {
                operations.execute(channel -> channel.exchangeDeclarePassive(properties.exchange()));
                operations.convertAndSend(properties.exchange(), properties.routingKey(), message);
                operations.waitForConfirmsOrDie(properties.confirmTimeout().toMillis());
                return null;
            });
        } catch (AmqpException ex) {
            throw new InvitationMailException("The mail queue did not accept the message: " + ex.getMessage(), true, ex);
        }
    }
}
