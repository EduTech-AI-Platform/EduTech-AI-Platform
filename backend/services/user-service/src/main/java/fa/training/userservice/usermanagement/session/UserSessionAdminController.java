package fa.training.userservice.usermanagement.session;

import fa.training.userservice.usermanagement.rbac.user.UserSessionDTO;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController @RequiredArgsConstructor
@RequestMapping("/api/users/{userId}/sessions")
public class UserSessionAdminController {
    private final UserSessionAdminService service;

    @GetMapping @PreAuthorize("hasAuthority('USER_SESSION_READ')")
    public List<UserSessionDTO> list(@PathVariable("userId") Long userId) { return service.list(userId); }

    @PostMapping("/{sessionId}/revoke") @PreAuthorize("hasAuthority('USER_SESSION_REVOKE')")
    public ResponseEntity<Void> revoke(@PathVariable("userId") Long userId,
            @PathVariable("sessionId") Long sessionId, @Valid @RequestBody RevokeSessionRequest request) {
        service.revoke(userId, sessionId, request.reason());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/revoke-all") @PreAuthorize("hasAuthority('USER_SESSION_REVOKE')")
    public ResponseEntity<Void> revokeAll(@PathVariable("userId") Long userId,
            @Valid @RequestBody RevokeSessionRequest request) {
        service.revoke(userId, null, request.reason());
        return ResponseEntity.noContent().build();
    }
}
