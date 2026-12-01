package fa.training.assessmentservice.messaging;

import java.util.Map;
import java.util.UUID;

public record EmailRequestedMessage(
        UUID messageId,
        String recipient,
        String templateKey,
        int templateVersion,
        String contextRef,
        Map<String, String> variables
) {
}
