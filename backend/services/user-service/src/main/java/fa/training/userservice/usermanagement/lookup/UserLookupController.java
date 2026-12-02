package fa.training.userservice.usermanagement.lookup;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/usermanagement/user-options")
public class UserLookupController {
    private final UserLookupService service;

    @GetMapping("/{kind}")
    @PreAuthorize("isAuthenticated()")
    public Page<UserLookupOption> get(@PathVariable("kind") String kind,
            @RequestParam(name = "resource", defaultValue = "USER") String resource,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "50") int size) {
        return service.get(kind, resource, page, size);
    }
}
