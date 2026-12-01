package fa.training.assessmentservice.security;

import fa.training.assessmentservice.domain.AttemptOwner;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;

public record CurrentActor(Long userId, Long tenantId, Set<String> roles, Supplier<Set<String>> permissionSource,
                           UUID participantId, UUID assessmentScope, Integer invitationGeneration,
                           String displayName) {

    public CurrentActor {
        roles = roles == null ? Set.of() : Set.copyOf(roles);
        permissionSource = permissionSource == null ? Set::of : permissionSource;
    }

    public CurrentActor(Long userId, Long tenantId, Set<String> roles, Supplier<Set<String>> permissionSource,
                        UUID participantId, UUID assessmentScope, Integer invitationGeneration) {
        this(userId, tenantId, roles, permissionSource, participantId, assessmentScope, invitationGeneration, null);
    }

    public CurrentActor(Long userId, Long tenantId, Set<String> roles, Supplier<Set<String>> permissionSource,
                        UUID participantId, UUID assessmentScope) {
        this(userId, tenantId, roles, permissionSource, participantId, assessmentScope, null);
    }

    public CurrentActor(Long userId, Long tenantId, Set<String> roles) {
        this(userId, tenantId, roles, Set::of, null, null);
    }

    public CurrentActor(Long userId, Long tenantId, Set<String> roles, Set<String> permissions,
                        UUID participantId, UUID assessmentScope) {
        this(userId, tenantId, roles, fixed(permissions), participantId, assessmentScope);
    }

    private static Supplier<Set<String>> fixed(Set<String> permissions) {
        Set<String> copy = permissions == null ? Set.of() : Set.copyOf(permissions);
        return () -> copy;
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

    public Long requireTenantId() {
        if (tenantId == null) {
            throw new AccessDeniedException("The access token does not carry a tenant");
        }
        return tenantId;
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
        return permissions().contains(code);
    }

    public AttemptOwner attemptOwner() {
        if ((userId == null) == (participantId == null)) {
            throw new AccessDeniedException("The access token must identify either a user or a guest participant");
        }
        return userId != null ? new AttemptOwner.User(userId) : new AttemptOwner.Guest(participantId);
    }
}
