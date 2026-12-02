package fa.training.userservice.system.auth.guest;

import jakarta.validation.Valid;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/internal/guest-tokens")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class InternalGuestTokenController {

    GuestTokenService guestTokenService;

    @PostMapping
    public GuestTokenResponse issue(@Valid @RequestBody GuestTokenRequest request) {
        return guestTokenService.issue(request);
    }
}
