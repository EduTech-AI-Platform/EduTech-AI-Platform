package fa.training.notificationservice.service;

import fa.training.notificationservice.dto.Email;

public interface EmailService {
    void send(Email email);
}
