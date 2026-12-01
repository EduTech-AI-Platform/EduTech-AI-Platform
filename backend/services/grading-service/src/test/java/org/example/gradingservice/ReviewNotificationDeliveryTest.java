package org.example.gradingservice;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.core.Message;
import org.example.gradingservice.domain.ReviewOutboxEvent;
import org.example.gradingservice.repository.ReviewOutboxRepository;
import org.example.gradingservice.config.ReviewNotificationProperties;
import org.example.gradingservice.service.impl.ReviewNotificationDelivery;
import tools.jackson.databind.json.JsonMapper;
class ReviewNotificationDeliveryTest {
    @Test void stableNotificationIdIsRetriedUntilBrokerConfirmsRouting() {
        ReviewOutboxRepository events=mock(ReviewOutboxRepository.class);
        RabbitTemplate rabbit=mock(RabbitTemplate.class);
        JsonMapper json=JsonMapper.builder().build();
        ReviewNotificationProperties properties=new ReviewNotificationProperties(); properties.setFrontendBaseUrl("https://lms.example.test");
        ReviewOutboxEvent event=new ReviewOutboxEvent(UUID.randomUUID(),1L,UUID.randomUUID(),"REVIEW_CHECK_REQUESTED",Instant.now(),"test",json.writeValueAsString(Map.of("recipient","teacher@example.test","assessmentTitle","Java")));
        when(events.lockPendingNotifications(any(),any())).thenReturn(List.of(event));
        doThrow(new IllegalStateException("broker unavailable")).when(rabbit).send(anyString(),anyString(),any(Message.class),any(CorrelationData.class));
        ReviewNotificationDelivery delivery=new ReviewNotificationDelivery(events,rabbit,json,properties);
        assertThat(delivery.deliverNext()).isTrue(); assertThat(event.getPublishedAt()).isNull(); assertThat(event.getAttempts()).isEqualTo(1);
        reset(rabbit);
        doAnswer(call -> {
            Message message=call.getArgument(2); CorrelationData correlation=call.getArgument(3);
            assertThat(json.readTree(message.getBody()).path("messageId").asText()).isEqualTo(event.getId().toString());
            assertThat(json.readTree(message.getBody()).path("variables").path("reviewUrl").asText()).endsWith("/peer-reviews/instructor/"+event.getAggregateId());
            correlation.getFuture().complete(new CorrelationData.Confirm(true,null)); return null;
        }).when(rabbit).send(anyString(),anyString(),any(Message.class),any(CorrelationData.class));
        delivery.deliverNext(); assertThat(event.getPublishedAt()).isNotNull(); assertThat(event.getAttempts()).isEqualTo(2);
        verify(events,times(2)).lockPendingNotifications(any(),any());
        verify(events,never()).lockPending(any(),any());
    }
}
