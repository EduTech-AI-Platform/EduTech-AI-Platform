package fa.training.userservice.usermanagement.rbac.user;

import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.security.UserPrincipal;
import fa.training.userservice.usermanagement.audit.AuditDTO;
import fa.training.userservice.usermanagement.audit.annotation.AuditLog;
import fa.training.userservice.system.auth.util.CookieUtil;
import fa.training.userservice.system.dashboard.TraineeSkillInsightResponse;
import fa.training.userservice.system.dashboard.TraineeSkillInsightService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/profile")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "User Profile", description = "APIs for managing user profile")
public class ProfileController {

    ProfileService profileService;
    TraineeSkillInsightService traineeSkillInsightService;
    CookieUtil cookieUtil;

    @GetMapping
    @Operation(summary = "Get user profile", description = "Retrieves the authenticated user's profile")
    public UserDTO getProfile(
            @AuthenticationPrincipal UserPrincipal principal) {
        return profileService.getProfile(requirePrincipal(principal).getUser().getId());
    }

    @GetMapping("/skill-insights")
    @Operation(summary = "Get skill insights for the authenticated trainee")
    public ResponseEntity<TraineeSkillInsightResponse> getSkillInsights(
            @AuthenticationPrincipal UserPrincipal principal) {
        Long currentUserId = requirePrincipal(principal).getUser().getId();
        return ResponseEntity.ok(traineeSkillInsightService.getOwnSkillInsights(currentUserId));
    }

    @PatchMapping
    @AuditLog(action = "PROFILE_UPDATE", description = "Updated user profile")
    @Operation(summary = "Update user profile", description = "Updates personal profile (avatar, password, address, phone, dob, gender, name)")
    public UserDTO updateProfile(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UserDTO request,
            @CookieValue(value = "refreshToken", required = false) String refreshToken) {
        return profileService.updateProfile(requirePrincipal(principal).getUser().getId(), request, refreshToken);
    }

    @GetMapping("/avatar")
    @Operation(summary = "Get user avatar", description = "Retrieves current avatar URL of the user")
    public ResponseEntity<java.util.Map<String, String>> getAvatar(
            @AuthenticationPrincipal UserPrincipal principal) {
        UserDTO profile = profileService.getProfile(requirePrincipal(principal).getUser().getId());
        String avatarUrl = (profile != null && profile.getAvatarUrl() != null) ? profile.getAvatarUrl() : "";
        return ResponseEntity.ok(java.util.Map.of("avatarUrl", avatarUrl));
    }

    @PostMapping(value = "/avatar", consumes = org.springframework.http.MediaType.MULTIPART_FORM_DATA_VALUE)
    @AuditLog(action = "AVATAR_UPLOAD", description = "Uploaded new profile avatar to Supabase Storage")
    @Operation(summary = "Upload user avatar", description = "Uploads an avatar image to Supabase Storage and updates the user profile")
    public ResponseEntity<java.util.Map<String, String>> uploadAvatar(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam("file") org.springframework.web.multipart.MultipartFile file) {
        String avatarUrl = profileService.uploadAvatar(requirePrincipal(principal).getUser().getId(), file);
        return ResponseEntity.ok(java.util.Map.of("avatarUrl", avatarUrl));
    }

    @GetMapping("/sessions")
    @Operation(summary = "Get active user sessions")
    public ResponseEntity<List<UserSessionDTO>> getSessions(
            @AuthenticationPrincipal UserPrincipal principal,
            @CookieValue(value = "refreshToken", required = false) String refreshToken) {
        return ResponseEntity.ok(profileService.getActiveSessions(requirePrincipal(principal).getUser().getId(), refreshToken));
    }

    @PostMapping("/sessions/revoke-all")
    @AuditLog(action = "SESSION_REVOKE_ALL", description = "Revoked all user login sessions across devices")
    @Operation(summary = "Revoke all user sessions across devices")
    public ResponseEntity<Void> revokeAllSessions(
            @AuthenticationPrincipal UserPrincipal principal,
            HttpServletResponse response) {
        profileService.revokeAllSessions(requirePrincipal(principal).getUser().getId());
        if (response != null && cookieUtil != null) {
            cookieUtil.clearRefreshTokenCookie(response);
        }
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/sessions/revoke-others")
    @AuditLog(action = "SESSION_REVOKE_OTHERS", description = "Revoked other user login sessions except current device")
    @Operation(summary = "Revoke all other user sessions except current device")
    public ResponseEntity<Void> revokeOtherSessions(
            @AuthenticationPrincipal UserPrincipal principal,
            @CookieValue(value = "refreshToken", required = false) String refreshToken) {
        profileService.revokeOtherSessions(requirePrincipal(principal).getUser().getId(), refreshToken);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/sessions/{sessionId}")
    @AuditLog(action = "SESSION_REVOKE", description = "Revoked specific user session")
    @Operation(summary = "Revoke specific user session")
    public ResponseEntity<Void> revokeSession(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long sessionId,
            @CookieValue(value = "refreshToken", required = false) String refreshToken,
            HttpServletResponse response) {
        Long targetUserId = requirePrincipal(principal).getUser().getId();
        if (refreshToken != null && response != null && cookieUtil != null && profileService.isCurrentSession(sessionId, refreshToken)) {
            cookieUtil.clearRefreshTokenCookie(response);
        }
        profileService.revokeSession(targetUserId, sessionId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/audit-logs")
    @Operation(summary = "Get audit logs for the current user")
    public ResponseEntity<List<AuditDTO>> getAuditLogs(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(profileService.getUserAuditLogs(requirePrincipal(principal).getUser().getEmail()));
    }

    private UserPrincipal requirePrincipal(UserPrincipal principal) {
        if (principal == null || principal.getUser() == null) {
            throw new BadRequestException("Authenticated user is required");
        }
        return principal;
    }
}
