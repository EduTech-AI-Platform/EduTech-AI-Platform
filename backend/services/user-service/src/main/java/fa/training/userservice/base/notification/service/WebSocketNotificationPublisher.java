package fa.training.userservice.base.notification.service;

import fa.training.userservice.base.notification.dto.NotificationMessage;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class WebSocketNotificationPublisher implements NotificationPublisher {

    private final SimpMessagingTemplate messagingTemplate;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    @Override
    public void broadcast(NotificationMessage message) {
        log.info("Broadcasting notification [{}] to /topic/notifications: {}", message.getId(), message.getTitle());
        persistSafely(message);
        messagingTemplate.convertAndSend("/topic/notifications", message);
    }

    @Override
    public void sendToUser(Long userId, NotificationMessage message) {
        if (userId == null) {
            log.warn("Cannot send notification with null userId");
            return;
        }
        message.setTargetUserId(userId);

        Optional<User> userOpt = userRepository.findById(userId);
        if (userOpt.isPresent()) {
            String email = userOpt.get().getEmail();
            message.setTargetUserEmail(email);
            log.info("Sending notification [{}] to user email {}: {}", message.getId(), email, message.getTitle());
            persistSafely(message);
            messagingTemplate.convertAndSendToUser(email, "/queue/notifications", message);
            messagingTemplate.convertAndSend("/queue/notifications-" + email, message);
        } else {
            persistSafely(message);
        }

        messagingTemplate.convertAndSendToUser(String.valueOf(userId), "/queue/notifications", message);
        messagingTemplate.convertAndSend("/queue/notifications-" + userId, message);
    }

    @Override
    public void sendToUser(String usernameOrEmail, NotificationMessage message) {
        if (usernameOrEmail == null || usernameOrEmail.isBlank()) {
            log.warn("Cannot send notification with empty username/email");
            return;
        }
        message.setTargetUserEmail(usernameOrEmail);
        userRepository.findByEmail(usernameOrEmail).ifPresent(u -> message.setTargetUserId(u.getId()));
        persistSafely(message);
        log.info("Sending notification [{}] to user {}: {}", message.getId(), usernameOrEmail, message.getTitle());
        messagingTemplate.convertAndSendToUser(usernameOrEmail, "/queue/notifications", message);
        messagingTemplate.convertAndSend("/queue/notifications-" + usernameOrEmail, message);
    }

    @Override
    public void sendToPermission(String permission, NotificationMessage message) {
        if (permission == null || permission.isBlank()) {
            log.warn("Cannot send notification with empty permission");
            return;
        }
        String cleanPermission = permission.trim().toUpperCase();
        message.setTargetPermission(cleanPermission);
        persistSafely(message);
        log.info("Sending notification [{}] to permission topic {}: {}", message.getId(), cleanPermission, message.getTitle());
        messagingTemplate.convertAndSend("/topic/permission." + cleanPermission, message);
    }

    @Override
    public void sendToRole(String role, NotificationMessage message) {
        if (role == null || role.isBlank()) {
            log.warn("Cannot send notification with empty role");
            return;
        }
        String cleanRole = role.replaceFirst("^ROLE_", "").toUpperCase();
        message.setTargetRole(cleanRole);
        persistSafely(message);
        log.info("Sending notification [{}] to role topic {}: {}", message.getId(), cleanRole, message.getTitle());
        messagingTemplate.convertAndSend("/topic/role." + cleanRole, message);
        messagingTemplate.convertAndSend("/topic/role.ROLE_" + cleanRole, message);
    }

    @Override
    public void sendToTopic(String topic, Object payload) {
        if (topic == null || topic.isBlank() || payload == null) {
            return;
        }
        messagingTemplate.convertAndSend(topic, payload);
        }

    private void persistSafely(NotificationMessage message) {
        try {
            notificationService.save(message);
        } catch (Exception e) {
            log.error("Failed to persist notification [{}]: {}", message.getId(), e.getMessage());
        }
    }
}
