package fa.training.userservice.base.notification.controller;

import fa.training.userservice.base.notification.dto.NotificationMessage;
import fa.training.userservice.base.notification.dto.NotificationSeverity;
import fa.training.userservice.base.notification.service.NotificationPublisher;
import fa.training.userservice.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
@Tag(name = "Live Notifications", description = "Endpoints for testing and triggering live WebSocket notifications")
public class NotificationTestController {

    private final NotificationPublisher notificationPublisher;

    @Operation(summary = "Broadcast a live notification to all connected users")
    @PostMapping("/broadcast")
    public ResponseEntity<Map<String, Object>> broadcast(
            @RequestParam(defaultValue = "System Announcement") String title,
            @RequestParam(defaultValue = "This is a broadcast announcement.") String message,
            @RequestParam(defaultValue = "INFO") NotificationSeverity severity
    ) {
        NotificationMessage notif = NotificationMessage.builder()
                .title(title)
                .message(message)
                .severity(severity)
                .type("BROADCAST")
                .build();
        notificationPublisher.broadcast(notif);
        return ResponseEntity.ok(Map.of("status", "sent", "notification", notif));
    }

    @Operation(summary = "Send a live notification to the currently logged in user")
    @PostMapping("/me")
    public ResponseEntity<Map<String, Object>> sendToMe(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "Personal Notification") String title,
            @RequestParam(defaultValue = "Here is your live personal notification.") String message,
            @RequestParam(defaultValue = "INFO") NotificationSeverity severity
    ) {
        if (principal == null || principal.getUser() == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Not authenticated"));
        }
        NotificationMessage notif = NotificationMessage.builder()
                .title(title)
                .message(message)
                .severity(severity)
                .type("PERSONAL")
                .targetUserId(principal.getUser().getId())
                .targetUserEmail(principal.getUser().getEmail())
                .build();
        notificationPublisher.sendToUser(principal.getUser().getId(), notif);
        return ResponseEntity.ok(Map.of("status", "sent", "notification", notif));
    }

    @Operation(summary = "Send a live notification to a specific user by ID")
    @PostMapping("/user/{userId}")
    public ResponseEntity<Map<String, Object>> sendToUser(
            @PathVariable Long userId,
            @RequestParam(defaultValue = "Direct Notification") String title,
            @RequestParam(defaultValue = "This is a direct notification.") String message,
            @RequestParam(defaultValue = "INFO") NotificationSeverity severity
    ) {
        NotificationMessage notif = NotificationMessage.builder()
                .title(title)
                .message(message)
                .severity(severity)
                .type("DIRECT")
                .targetUserId(userId)
                .build();
        notificationPublisher.sendToUser(userId, notif);
        return ResponseEntity.ok(Map.of("status", "sent", "notification", notif));
    }
}
