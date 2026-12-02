package fa.training.userservice.base.notification.service;

import fa.training.userservice.base.notification.dto.NotificationMessage;
import fa.training.userservice.base.notification.entity.Notification;
import fa.training.userservice.security.UserPrincipal;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface NotificationService {

    Notification save(NotificationMessage message);

    Page<NotificationMessage> getMyNotifications(UserPrincipal principal, boolean unreadOnly, Pageable pageable);

    long getUnreadCount(UserPrincipal principal);

    NotificationMessage markAsRead(Long id, UserPrincipal principal);

    void markAllAsRead(UserPrincipal principal);

    void deleteNotification(Long id, UserPrincipal principal);

    Page<NotificationMessage> getSecurityAlerts(String status, String severity, String search, Pageable pageable);

    int markSecurityAlertsUnblocked(Long userId, String clientKey);
}
