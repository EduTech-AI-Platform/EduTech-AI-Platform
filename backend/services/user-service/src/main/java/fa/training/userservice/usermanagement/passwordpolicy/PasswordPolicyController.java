package fa.training.userservice.usermanagement.passwordpolicy;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/password-policies")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Password Policy Management", description = "APIs for managing system password policy")
public class PasswordPolicyController {

    PasswordPolicyService passwordPolicyService;

    @GetMapping("/public")
    @Operation(summary = "Get active password policy", description = "Returns active password policy requirements for client validation")
    public ResponseEntity<PasswordPolicyDTO> getPublicPolicy() {
        return ResponseEntity.ok(passwordPolicyService.getActivePolicy());
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PASSWORD_POLICY_READ')")
    @Operation(summary = "Get system password policy")
    public ResponseEntity<PasswordPolicyDTO> getPolicy() {
        return ResponseEntity.ok(passwordPolicyService.getActivePolicy());
    }

    @PutMapping
    @PreAuthorize("hasAuthority('PASSWORD_POLICY_UPDATE')")
    @Operation(summary = "Update system password policy")
    public ResponseEntity<PasswordPolicyDTO> updatePolicy(@Valid @RequestBody PasswordPolicyDTO request) {
        return ResponseEntity.ok(passwordPolicyService.updateActivePolicy(request));
    }
}
