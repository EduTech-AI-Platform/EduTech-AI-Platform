package fa.training.notificationservice.manual;

import fa.training.notificationservice.messaging.EmailRequested;
import org.springframework.amqp.rabbit.connection.CachingConnectionFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;

import java.util.Map;
import java.util.UUID;

public final class PublishEmailRequestMain {

    private PublishEmailRequestMain() {
    }

    public static void main(String[] args) throws Exception {
        String toEmail = required("TO_EMAIL");
        String exchange = env("RABBIT_EXCHANGE", "notification.exchange");
        String routingKey = env("RABBIT_ROUTING_KEY", "email.requested");
        boolean duplicate = Boolean.parseBoolean(env("DUPLICATE", "false"));

        CachingConnectionFactory connectionFactory = new CachingConnectionFactory(
                env("RABBIT_HOST", "localhost"), Integer.parseInt(env("RABBIT_PORT", "5672")));
        connectionFactory.setUsername(required("RABBIT_USER"));
        connectionFactory.setPassword(required("RABBIT_PASSWORD"));
        if (Boolean.parseBoolean(env("RABBIT_SSL", "false"))) {
            connectionFactory.getRabbitConnectionFactory().useSslProtocol();
        }

        try {
            RabbitTemplate template = new RabbitTemplate(connectionFactory);
            template.setMessageConverter(new JacksonJsonMessageConverter());
            EmailRequested request = buildRequest(toEmail);
            publish(template, exchange, routingKey, request, duplicate);
            System.out.printf("Published messageId=%s to exchange=%s routingKey=%s duplicate=%s%n",
                    request.messageId(), exchange, routingKey, duplicate);
        } finally {
            connectionFactory.destroy();
        }
    }

    public static void publish(RabbitTemplate template, String exchange, String routingKey,
                               EmailRequested request, boolean duplicate) {
        template.convertAndSend(exchange, routingKey, request);
        if (duplicate) {
            template.convertAndSend(exchange, routingKey, request);
        }
    }

    public static EmailRequested buildRequest(String toEmail) {
        UUID messageId = UUID.randomUUID();
        return new EmailRequested(
                messageId,
                toEmail,
                "exam-invitation",
                1,
                "invitation-demo-" + messageId.toString().substring(0, 8),
                Map.of("candidateName", env("CANDIDATE_NAME", "Bạn"),
                        "examName", "Java Core Final",
                        "startTime", "09:00 ngày 01/11/2026",
                        "link", "https://exam.example.test/invite?token=demo-token"));
    }

    private static String required(String name) {
        String value = System.getenv(name);
        if (value == null || value.isBlank()) {
            throw new IllegalStateException("Environment variable " + name + " is required");
        }
        return value;
    }

    private static String env(String name, String defaultValue) {
        String value = System.getenv(name);
        return value == null || value.isBlank() ? defaultValue : value;
    }
}
