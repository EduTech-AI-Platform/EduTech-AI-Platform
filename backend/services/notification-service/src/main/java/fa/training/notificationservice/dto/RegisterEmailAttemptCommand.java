package fa.training.notificationservice.dto;

import java.util.Objects;
import java.util.UUID;

public record RegisterEmailAttemptCommand(
        UUID messageId,
        String recipient,
        String templateKey,
        int templateVersion,
        String contextRef
) {
    public RegisterEmailAttemptCommand {
        Objects.requireNonNull(messageId, "messageId is required");
        Objects.requireNonNull(recipient, "recipient is required");
        Objects.requireNonNull(templateKey, "templateKey is required");
    }
}
