package fa.training.userservice.usermanagement.account;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/users/{id}")
public class UserAccountStateController {
    private final UserAccountStateService service;

    @PostMapping("/suspend")
    @PreAuthorize("hasAuthority('USER_SUSPEND')")
    public AccountStateResponse suspend(@PathVariable("id") Long id, @Valid @RequestBody AccountStateRequest request) {
        return service.suspend(id, request);
    }

    @PostMapping("/deactivate")
    @PreAuthorize("hasAuthority('USER_DEACTIVATE')")
    public AccountStateResponse deactivate(@PathVariable("id") Long id, @Valid @RequestBody AccountStateRequest request) {
        return service.deactivate(id, request);
    }

    @PostMapping("/reactivate")
    @PreAuthorize("hasAuthority('USER_REACTIVATE')")
    public AccountStateResponse reactivate(@PathVariable("id") Long id, @Valid @RequestBody AccountStateRequest request) {
        return service.reactivate(id, request);
    }
}
