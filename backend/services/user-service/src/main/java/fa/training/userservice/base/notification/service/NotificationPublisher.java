package fa.training.userservice.base.notification.service;

import fa.training.userservice.base.notification.dto.NotificationMessage;

public interface NotificationPublisher {

    void broadcast(NotificationMessage message);

    void sendToUser(Long userId, NotificationMessage message);

    void sendToUser(String usernameOrEmail, NotificationMessage message);

    void sendToRole(String role, NotificationMessage message);

    void sendToPermission(String permission, NotificationMessage message);

    void sendToTopic(String topic, Object payload);
}
