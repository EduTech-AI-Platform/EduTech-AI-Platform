package fa.training.assessmentservice.security;

import lombok.RequiredArgsConstructor;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Component
@RequiredArgsConstructor
public class ActorJwtConverter implements Converter<Jwt, ActorAuthentication> {

    private static final String FIRST_NAME_CLAIM = "firstName";
    private static final String LAST_NAME_CLAIM = "lastName";
    private static final String EMAIL_CLAIM = "email";
    private static final int DISPLAY_NAME_LIMIT = 255;

    private final ActorClaimsProperties claims;
    private final PermissionResolver permissionResolver;

    @Override
    public ActorAuthentication convert(Jwt jwt) {
        Long userId = longClaim(jwt, claims.userId());
        Set<String> roles = Set.copyOf(stringList(jwt, claims.roles()));
        Supplier<Set<String>> permissions = userId == null
                ? Set::of
                : new LazyPermissions(() -> permissionResolver.resolve(userId, jwt.getTokenValue()));
        Long generation = longClaim(jwt, claims.invitationGeneration());
        CurrentActor actor = new CurrentActor(
                userId,
                longClaim(jwt, claims.tenantId()),
                roles,
                permissions,
                uuidClaim(jwt, claims.participantId()),
                uuidClaim(jwt, claims.assessmentId()),
                generation == null ? null : generation.intValue(),
                displayName(jwt));
        List<GrantedAuthority> authorities = roles.stream()
                .<GrantedAuthority>map(role -> new SimpleGrantedAuthority("ROLE_" + role.toUpperCase(Locale.ROOT)))
                .toList();
        return new ActorAuthentication(actor, jwt, authorities);
    }

    private String displayName(Jwt jwt) {
        String name = Stream.of(jwt.getClaimAsString(FIRST_NAME_CLAIM), jwt.getClaimAsString(LAST_NAME_CLAIM))
                .filter(part -> part != null && !part.isBlank())
                .map(String::strip)
                .collect(Collectors.joining(" "));
        if (name.isEmpty()) {
            String email = jwt.getClaimAsString(EMAIL_CLAIM);
            name = email == null ? "" : email.strip();
        }
        if (name.isEmpty()) {
            return null;
        }
        return name.length() > DISPLAY_NAME_LIMIT ? name.substring(0, DISPLAY_NAME_LIMIT) : name;
    }

    private List<String> stringList(Jwt jwt, String name) {
        return Optional.ofNullable(jwt.getClaimAsStringList(name)).orElse(List.of());
    }

    private Long longClaim(Jwt jwt, String name) {
        Object value = jwt.getClaim(name);
        if (value instanceof Number number) {
            return number.longValue();
        }
        if (value instanceof String text) {
            try {
                return Long.valueOf(text);
            } catch (IllegalArgumentException ex) {
                return null;
            }
        }
        return null;
    }

    private UUID uuidClaim(Jwt jwt, String name) {
        Object value = jwt.getClaim(name);
        if (value instanceof String text) {
            try {
                return UUID.fromString(text);
            } catch (IllegalArgumentException ex) {
                return null;
            }
        }
        return null;
    }
}
