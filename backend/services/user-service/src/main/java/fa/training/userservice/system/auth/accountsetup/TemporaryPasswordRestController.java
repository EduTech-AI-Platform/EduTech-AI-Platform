package fa.training.userservice.system.auth.accountsetup;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/auth/account-setup/temporary/api")
public class TemporaryPasswordRestController {
    private final TemporaryPasswordSetupService setup;
    public record VerifyRequest(@NotBlank String token) {}

    @PostMapping("/verify")
    public ResponseEntity<Map<String, Boolean>> verify(@Valid @RequestBody VerifyRequest request) {
        setup.verify(request.token());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(Map.of("valid", true));
    }

    @PostMapping("/complete")
    public ResponseEntity<Map<String, String>> complete(@Valid @RequestBody AccountSetupRequest request) {
        setup.complete(request.token(), request.password(), request.confirmPassword());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(Map.of("message", "Password updated. Please sign in."));
    }
}
