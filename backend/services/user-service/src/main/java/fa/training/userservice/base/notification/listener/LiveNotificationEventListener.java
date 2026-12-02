package fa.training.userservice.base.notification.listener;

import fa.training.userservice.base.notification.dto.NotificationMessage;
import fa.training.userservice.base.notification.event.LiveNotificationEvent;
import fa.training.userservice.base.notification.service.NotificationPublisher;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class LiveNotificationEventListener {

    private final NotificationPublisher notificationPublisher;

    @Async
    @EventListener
    public void handleLiveNotificationEvent(LiveNotificationEvent event) {
        NotificationMessage msg = event.getNotification();
        if (msg == null) return;

        if (msg.getTargetUserId() != null) {
            notificationPublisher.sendToUser(msg.getTargetUserId(), msg);
        } else if (msg.getTargetUserEmail() != null && !msg.getTargetUserEmail().isBlank()) {
            notificationPublisher.sendToUser(msg.getTargetUserEmail(), msg);
        } else if (msg.getTargetPermission() != null && !msg.getTargetPermission().isBlank()) {
            notificationPublisher.sendToPermission(msg.getTargetPermission(), msg);
        } else if (msg.getTargetRole() != null && !msg.getTargetRole().isBlank()) {
            notificationPublisher.sendToRole(msg.getTargetRole(), msg);
        } else {
            notificationPublisher.broadcast(msg);
        }
    }
}
