package fa.training.userservice.usermanagement.rbac.authorization;

import fa.training.userservice.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/me")
public class CurrentAccessController {

    private final CurrentAccessService currentAccessService;

    @GetMapping("/access")
    public CurrentAccessDTO getAccess(@AuthenticationPrincipal UserPrincipal principal) {
        return currentAccessService.getAccess(principal);
    }
}