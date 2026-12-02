package fa.training.courseservice.config;

import org.springframework.amqp.core.TopicExchange;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitMqConfig {

    public static final String COURSE_EVENTS_EXCHANGE = "edutech.course.events";

    @Bean
    public TopicExchange courseEventsExchange() {
        return new TopicExchange(COURSE_EVENTS_EXCHANGE, true, false);
    }
}
