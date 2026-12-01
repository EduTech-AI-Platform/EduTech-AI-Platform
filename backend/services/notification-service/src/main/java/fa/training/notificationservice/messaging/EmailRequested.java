package fa.training.notificationservice.messaging;

import java.util.Map;
import java.util.Objects;
import java.util.UUID;

public record EmailRequested(
        UUID messageId,
        String recipient,
        String templateKey,
        int templateVersion,
        String contextRef,
        Map<String, String> variables
) {
    public EmailRequested {
        Objects.requireNonNull(messageId, "messageId is required");
        Objects.requireNonNull(recipient, "recipient is required");
        Objects.requireNonNull(templateKey, "templateKey is required");
        Objects.requireNonNull(contextRef, "contextRef is required");
        variables = variables == null ? Map.of() : Map.copyOf(variables);
    }
}
