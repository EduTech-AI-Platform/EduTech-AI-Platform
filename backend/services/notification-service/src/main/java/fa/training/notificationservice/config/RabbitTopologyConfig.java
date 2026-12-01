package fa.training.notificationservice.config;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Declarable;
import org.springframework.amqp.core.Declarables;
import org.springframework.amqp.core.DirectExchange;
import org.springframework.amqp.core.ExchangeBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.support.converter.JacksonJavaTypeMapper;
import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.ArrayList;
import java.util.List;

@Configuration
@EnableConfigurationProperties(NotificationEmailProperties.class)
public class RabbitTopologyConfig {

    @Bean
    public MessageConverter messageConverter() {
        JacksonJsonMessageConverter converter = new JacksonJsonMessageConverter();
        converter.setTypePrecedence(JacksonJavaTypeMapper.TypePrecedence.INFERRED);
        return converter;
    }

    @Bean
    public Declarables emailDeclarables(NotificationEmailProperties properties) {
        List<Declarable> declarables = new ArrayList<>();

        DirectExchange exchange = ExchangeBuilder.directExchange(properties.exchange())
                .durable(true)
                .build();
        DirectExchange deadLetterExchange = ExchangeBuilder.directExchange(properties.deadLetterExchange())
                .durable(true)
                .build();
        Queue mainQueue = QueueBuilder.durable(properties.queue())
                .deadLetterExchange(properties.deadLetterExchange())
                .deadLetterRoutingKey(properties.deadLetterQueue())
                .build();
        Queue deadLetterQueue = QueueBuilder.durable(properties.deadLetterQueue())
                .build();
        Binding mainBinding = BindingBuilder.bind(mainQueue).to(exchange).with(properties.routingKey());
        Binding deadLetterBinding = BindingBuilder.bind(deadLetterQueue).to(deadLetterExchange).with(properties.deadLetterQueue());

        declarables.add(exchange);
        declarables.add(deadLetterExchange);
        declarables.add(mainQueue);
        declarables.add(deadLetterQueue);
        declarables.add(mainBinding);
        declarables.add(deadLetterBinding);

        for (int tier = 1; tier <= properties.retryDelays().size(); tier++) {
            declarables.add(QueueBuilder.durable(properties.retryQueue(tier))
                    .ttl((int) properties.retryDelays().get(tier - 1).toMillis())
                    .deadLetterExchange(properties.exchange())
                    .deadLetterRoutingKey(properties.routingKey())
                    .build());
        }

        return new Declarables(declarables);
    }
}
