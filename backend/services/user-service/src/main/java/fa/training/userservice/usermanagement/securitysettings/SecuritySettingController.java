package fa.training.userservice.usermanagement.securitysettings;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/security-settings")
@Tag(name = "Security Settings Management", description = "APIs for managing live API rate limits and login lockout controls")
public class SecuritySettingController {

    private final SecuritySettingService securitySettingService;

    @GetMapping
    @PreAuthorize("hasAnyAuthority('PASSWORD_POLICY_READ', 'ADMIN', 'ROLE_ADMIN')")
    @Operation(summary = "Get current security controls and rate limit settings")
    public ResponseEntity<SecuritySettingDTO> getSettings() {
        return ResponseEntity.ok(securitySettingService.getSettings());
    }

    @PutMapping
    @PreAuthorize("hasAnyAuthority('PASSWORD_POLICY_UPDATE', 'ADMIN', 'ROLE_ADMIN')")
    @Operation(summary = "Update security controls and rate limit settings")
    public ResponseEntity<SecuritySettingDTO> updateSettings(@Valid @RequestBody SecuritySettingDTO request) {
        return ResponseEntity.ok(securitySettingService.updateSettings(request));
    }
}

