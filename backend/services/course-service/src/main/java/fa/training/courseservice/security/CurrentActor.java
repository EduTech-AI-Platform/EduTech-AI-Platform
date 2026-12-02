package fa.training.courseservice.security;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.function.Supplier;

public record CurrentActor(
        Long userId,
        Long tenantId,
        Set<String> roles,
        Supplier<Set<String>> permissionSource,
        String email,
        String displayName
) {
    public CurrentActor {
        roles = roles == null ? Set.of() : Set.copyOf(roles);
        permissionSource = permissionSource == null ? Set::of : permissionSource;
    }

    public static Optional<CurrentActor> current() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof CurrentActor actor) {
            return Optional.of(actor);
        }
        return Optional.empty();
    }

    public static CurrentActor require() {
        return current().orElseThrow(() -> new AccessDeniedException("Authentication is required"));
    }

    public Long requireUserId() {
        if (userId == null) {
            throw new AccessDeniedException("The access token does not identify a user");
        }
        return userId;
    }

    public Set<String> permissions() {
        return permissionSource.get();
    }

    public boolean hasPermission(String code) {
        return code != null && permissions().contains(code);
    }

    public boolean hasRole(String role) {
        if (role == null) return false;
        String target = role.trim().toUpperCase(Locale.ROOT);
        return roles.stream().anyMatch(r -> r.trim().toUpperCase(Locale.ROOT).equals(target));
    }
}
