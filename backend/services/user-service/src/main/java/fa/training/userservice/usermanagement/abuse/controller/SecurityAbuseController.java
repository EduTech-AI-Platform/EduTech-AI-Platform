package fa.training.userservice.usermanagement.abuse.controller;

import fa.training.userservice.base.notification.service.NotificationService;
import fa.training.userservice.usermanagement.rbac.user.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/security")
@RequiredArgsConstructor
@Tag(name = "Security Abuse Management", description = "Admin endpoints for managing rate-limit and security abuse blocks")
public class SecurityAbuseController {

    private final NotificationService notificationService;

    @Autowired(required = false)
    private UserService userService;

    @Operation(summary = "Unblock a rate-limited/blocked user and clear cooldown (Admin)")
    @PreAuthorize("hasAuthority('SECURITY_ALERT_READ') or hasAuthority('USER_UPDATE') or hasRole('ADMIN')")
    @PostMapping("/unblock-user/{userId}")
    public ResponseEntity<Map<String, Object>> unblockUser(@PathVariable Long userId) {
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
}

