package fa.training.notificationservice.service;

import fa.training.notificationservice.dto.Email;

import java.util.Map;

public interface EmailTemplateRenderer {
    Email render(String templateKey, int templateVersion, String recipient,
                 Map<String, String> variables);
}
