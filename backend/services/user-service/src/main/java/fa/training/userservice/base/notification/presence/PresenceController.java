package fa.training.userservice.base.notification.presence;

import fa.training.userservice.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/presence")
@RequiredArgsConstructor
@Tag(name = "Presence", description = "Online users presence detection")
@SecurityRequirement(name = "Bearer Authentication")
public class PresenceController {

    private final WebSocketPresenceService presenceService;

    @GetMapping("/users")
    @Operation(summary = "Get list of online users", description = "Retrieves users currently connected via WebSocket and their active or idle status")
    public ResponseEntity<List<UserPresenceDTO>> getOnlineUsers() {
        return ResponseEntity.ok(presenceService.getOnlineUsers());
    }

    @MessageMapping("/presence.status")
    public void handleStatusUpdate(
            @Payload(required = false) PresenceStatusPayload payload,
            StompHeaderAccessor accessor,
            Authentication authentication
    ) {
        String sessionId = accessor != null ? accessor.getSessionId() : null;
        Long userId = null;

        if (accessor != null && accessor.getSessionAttributes() != null) {
            Object idObj = accessor.getSessionAttributes().get("userId");
            if (idObj instanceof Number n) {
                userId = n.longValue();
            }
        }

        Principal p = authentication != null ? authentication : (accessor != null ? accessor.getUser() : null);
        if (userId == null && p instanceof Authentication auth && auth.getPrincipal() instanceof UserPrincipal principal && principal.getUser() != null) {
            userId = principal.getUser().getId();
        }

        String status = payload != null && payload.getStatus() != null ? payload.getStatus() : "ACTIVE";
        presenceService.updateStatus(sessionId, userId, status);
    }
}
