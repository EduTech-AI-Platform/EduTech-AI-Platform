package org.example.gradingservice.service.impl;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.config.ReviewNotificationProperties;
import org.example.gradingservice.domain.ReviewOutboxEvent;
import org.example.gradingservice.repository.ReviewOutboxRepository;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
@Service @RequiredArgsConstructor
@ConditionalOnProperty(name="app.review.notifications.enabled",havingValue="true")
public class ReviewNotificationDelivery {
    private final ReviewOutboxRepository events;
    private final RabbitTemplate rabbit;
    private final JsonMapper json;
    private final ReviewNotificationProperties properties;
    @Transactional
    public boolean deliverNext() {
        for (ReviewOutboxEvent event : events.lockPendingNotifications(Instant.now(),PageRequest.of(0,1))) {
            try {
                if (properties.getFrontendBaseUrl() == null || !properties.getFrontendBaseUrl().matches("https?://[^\\s]+"))
                    throw new IllegalStateException("Notification frontend URL is missing");
                JsonNode payload = json.readTree(event.getPayload());
                String url = properties.getFrontendBaseUrl().replaceAll("/$","") + "/peer-reviews/instructor/" + event.getAggregateId();
                byte[] body = json.writeValueAsBytes(Map.of("messageId",event.getId(),"recipient",payload.path("recipient").asText(),
                        "templateKey","review-check-requested","templateVersion",1,"contextRef",event.getAggregateId().toString(),
                        "variables",Map.of("assessmentTitle",payload.path("assessmentTitle").asText(),"reviewUrl",url)));
                MessageProperties headers = new MessageProperties(); headers.setContentType("application/json");
                headers.setDeliveryMode(MessageDeliveryMode.PERSISTENT); headers.setMessageId(event.getId().toString());
                CorrelationData correlation = new CorrelationData(event.getId().toString());
                rabbit.setMandatory(true);
                rabbit.send(properties.getExchange(),properties.getRoutingKey(),new Message(body,headers),correlation);
                CorrelationData.Confirm confirm = correlation.getFuture().get(5,TimeUnit.SECONDS);
                if (!confirm.ack() || correlation.getReturned() != null) throw new IllegalStateException("Notification was not routed");
                event.delivered();
            } catch (InterruptedException interrupted) { Thread.currentThread().interrupt(); event.failed(); }
            catch (Exception unavailable) { event.failed(); }
            return true;
        }
        return false;
    }
}
