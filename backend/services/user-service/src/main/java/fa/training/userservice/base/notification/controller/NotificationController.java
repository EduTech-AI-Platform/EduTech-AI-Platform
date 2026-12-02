package fa.training.userservice.base.notification.controller;

import fa.training.userservice.base.notification.dto.NotificationMessage;
import fa.training.userservice.base.notification.service.NotificationService;
import fa.training.userservice.security.UserPrincipal;
import fa.training.userservice.usermanagement.rbac.user.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
@Tag(name = "Notifications", description = "Endpoints for retrieving and managing persisted notifications")
public class NotificationController {

    private final NotificationService notificationService;

    @Autowired(required = false)
    private UserService userService;

    @Operation(summary = "Get persisted notifications for the authenticated user")
    @GetMapping
    public ResponseEntity<Page<NotificationMessage>> getMyNotifications(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size,
            @RequestParam(defaultValue = "false") boolean unreadOnly
    ) {
        Pageable pageable = PageRequest.of(page, Math.min(size, 100));
        return ResponseEntity.ok(notificationService.getMyNotifications(principal, unreadOnly, pageable));
    }

    @Operation(summary = "Get all security & rate-limit violation alerts for Admin")
    @PreAuthorize("hasAuthority('SECURITY_ALERT_READ') or hasRole('ADMIN')")
    @GetMapping("/security-alerts")
    public ResponseEntity<Page<NotificationMessage>> getSecurityAlerts(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String severity,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size
    ) {
        Pageable pageable = PageRequest.of(page, Math.min(size, 200));
        return ResponseEntity.ok(notificationService.getSecurityAlerts(status, severity, search, pageable));
    }

    @Operation(summary = "Unblock a rate-limited/blocked user and clear cooldown (Admin)")
    @PreAuthorize("hasAuthority('SECURITY_ALERT_READ') or hasAuthority('USER_UPDATE') or hasRole('ADMIN')")
    @PostMapping("/security-alerts/unblock/{userId}")
    public ResponseEntity<Map<String, Object>> unblockUserFromSecurityAlerts(
            @PathVariable Long userId
    ) {
        if (userService != null) {
            try {
                userService.unlockUser(userId);
            } catch (Exception ignored) {
            }
        }
        int updatedAlerts = notificationService.markSecurityAlertsUnblocked(userId, "user:" + userId);
        return ResponseEntity.ok(Map.of(
                "message", "User unblocked and rate-limit cooldown cleared successfully",
                "userId", userId,
                "status", "UNBLOCKED",
                "updatedAlerts", updatedAlerts
        ));
    }

    @Operation(summary = "Unblock a rate-limited client key such as ip:x.x.x.x or user:id (Admin)")
    @PreAuthorize("hasAuthority('SECURITY_ALERT_READ') or hasRole('ADMIN')")
    @PostMapping("/security-alerts/unblock-key")
    public ResponseEntity<Map<String, Object>> unblockClientKey(
            @RequestParam String clientKey
    ) {
        Long userId = null;
        if (clientKey != null && clientKey.startsWith("user:")) {
            try {
                userId = Long.parseLong(clientKey.substring(5).trim());
                if (userService != null) {
                    userService.unlockUser(userId);
                }
            } catch (Exception ignored) {
            }
        }
        int updatedAlerts = notificationService.markSecurityAlertsUnblocked(userId, clientKey);
        return ResponseEntity.ok(Map.of(
                "message", "Client unblocked and rate-limit cooldown cleared successfully",
                "clientKey", clientKey != null ? clientKey : "",
                "status", "UNBLOCKED",
                "updatedAlerts", updatedAlerts
        ));
    }

    @Operation(summary = "Get unread notification count for the authenticated user")
    @GetMapping("/unread-count")
    public ResponseEntity<Map<String, Long>> getUnreadCount(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        long count = notificationService.getUnreadCount(principal);
        return ResponseEntity.ok(Map.of("unreadCount", count));
    }

    @Operation(summary = "Mark a notification as read")
    @RequestMapping(value = "/{id}/read", method = {RequestMethod.PATCH, RequestMethod.PUT})
    public ResponseEntity<NotificationMessage> markAsRead(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(notificationService.markAsRead(id, principal));
    }

    @Operation(summary = "Mark all accessible notifications as read")
    @RequestMapping(value = "/read-all", method = {RequestMethod.PATCH, RequestMethod.PUT})
    public ResponseEntity<Map<String, String>> markAllAsRead(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        notificationService.markAllAsRead(principal);
        return ResponseEntity.ok(Map.of("message", "All notifications marked as read"));
    }

    @Operation(summary = "Soft-delete a notification")
    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> deleteNotification(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        notificationService.deleteNotification(id, principal);
        return ResponseEntity.ok(Map.of("message", "Notification deleted"));
    }
}
