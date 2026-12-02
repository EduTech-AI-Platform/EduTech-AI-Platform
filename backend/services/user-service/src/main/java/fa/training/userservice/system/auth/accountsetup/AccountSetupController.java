package fa.training.userservice.system.auth.accountsetup;

import fa.training.userservice.exception.BadRequestException;
import jakarta.validation.Valid;
import lombok.AccessLevel;
import lombok.experimental.FieldDefaults;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.view.RedirectView;

import java.util.Map;

@RestController
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AccountSetupController {

    AccountSetupService accountSetupService;
    String frontendUrl;

    public AccountSetupController(
            AccountSetupService accountSetupService,
            @Value("${app.frontend-domain}") String frontendUrl
    ) {
        this.accountSetupService = accountSetupService;
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");
    }

    @GetMapping("/set-password")
    public RedirectView redirectToFrontend(@RequestParam(value = "token", required = false) String token) {
        String target = frontendUrl + "/set-password" + (token != null && !token.isBlank() ? "?token=" + token : "");
        return new RedirectView(target);
    }

    @GetMapping({"/api/auth/set-password/verify", "/api/auth/account-setup/verify"})
    public ResponseEntity<Map<String, Object>> verifyToken(
            @RequestParam(value = "token", required = false) String token
    ) {
        if (!accountSetupService.isTokenValid(token)) {
            throw new BadRequestException("The setup link is invalid or has expired");
        }
        return ResponseEntity.ok(Map.of("valid", true));
    }

    @PostMapping({"/api/auth/set-password", "/api/auth/account-setup"})
    public ResponseEntity<Map<String, String>> completeSetup(
            @Valid @RequestBody AccountSetupRequest request
    ) {
        accountSetupService.completeSetup(request.token(), request.password(), request.confirmPassword());
        return ResponseEntity.ok(Map.of("message", "Account activated and password set successfully"));
    }
}
