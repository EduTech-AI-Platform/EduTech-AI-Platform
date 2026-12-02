package fa.training.userservice.system.auth.twofactor;

import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.security.UserPrincipal;
import fa.training.userservice.system.auth.twofactor.dto.TwoFactorSetupResponse;
import fa.training.userservice.system.auth.twofactor.dto.TwoFactorStatusResponse;
import fa.training.userservice.system.auth.twofactor.dto.TwoFactorVerifyRequest;
import fa.training.userservice.usermanagement.audit.annotation.AuditLog;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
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
@RequestMapping({"/api/profile/2fa", "/api/2fa"})
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Two-Factor Authentication", description = "APIs for managing two-factor authentication")
public class TwoFactorController {

    TwoFactorService twoFactorService;

    @PostMapping("/setup")
    @Operation(summary = "Setup 2FA", description = "Generate secret and QR code for 2FA setup")
    public ResponseEntity<TwoFactorSetupResponse> setup2FA(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Long userId) {
        Long targetUserId = resolveUserId(principal, userId);
        return ResponseEntity.ok(twoFactorService.setup(targetUserId));
    }

    @PostMapping("/enable")
    @AuditLog(action = "2FA_ENABLE", description = "Enabled two-factor authentication")
    @Operation(summary = "Enable 2FA", description = "Verify OTP and enable 2FA")
    public ResponseEntity<List<String>> enable2FA(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Long userId,
            @Valid @RequestBody TwoFactorVerifyRequest request) {
        Long targetUserId = resolveUserId(principal, userId);
        List<String> backupCodes = twoFactorService.enable(targetUserId, request.code());
        return ResponseEntity.ok(backupCodes);
    }

    @PostMapping("/disable")
    @AuditLog(action = "2FA_DISABLE", description = "Disabled two-factor authentication")
    @Operation(summary = "Disable 2FA", description = "Verify OTP and disable 2FA")
    public ResponseEntity<Void> disable2FA(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Long userId,
            @Valid @RequestBody TwoFactorVerifyRequest request) {
        Long targetUserId = resolveUserId(principal, userId);
        twoFactorService.disable(targetUserId, request.code());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/status")
    @Operation(summary = "Get 2FA status")
    public ResponseEntity<TwoFactorStatusResponse> get2FAStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Long userId) {
        Long targetUserId = resolveUserId(principal, userId);
        return ResponseEntity.ok(twoFactorService.getStatus(targetUserId));
    }

    @PostMapping("/backup-codes/regenerate")
    @AuditLog(action = "2FA_REGENERATE_CODES", description = "Regenerated 2FA backup codes")
    @Operation(summary = "Regenerate backup codes")
    public ResponseEntity<List<String>> regenerateBackupCodes(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Long userId,
            @Valid @RequestBody TwoFactorVerifyRequest request) {
        Long targetUserId = resolveUserId(principal, userId);
        List<String> codes = twoFactorService.regenerateBackupCodes(targetUserId, request.code());
        return ResponseEntity.ok(codes);
    }

    private Long resolveUserId(UserPrincipal principal, Long userId) {
        if (principal != null && principal.getUser() != null) {
            return principal.getUser().getId();
        }
        if (userId != null) {
            return userId;
        }
        throw new BadRequestException("User is not authenticated and no userId was provided");
    }
}
