package fa.training.courseservice.security;

import lombok.RequiredArgsConstructor;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Component
@RequiredArgsConstructor
public class ActorJwtConverter implements Converter<Jwt, ActorAuthentication> {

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

        CurrentActor actor = new CurrentActor(
                userId,
                longClaim(jwt, claims.tenantId()),
                roles,
                permissions,
                jwt.getClaimAsString(claims.email()),
                displayName(jwt)
        );

        List<GrantedAuthority> authorities = new ArrayList<>();
        roles.forEach(role -> authorities.add(new SimpleGrantedAuthority("ROLE_" + role.toUpperCase(Locale.ROOT))));
        permissions.get().forEach(perm -> authorities.add(new SimpleGrantedAuthority(perm)));

        return new ActorAuthentication(actor, jwt, authorities);
    }

    private String displayName(Jwt jwt) {
        String name = Stream.of(jwt.getClaimAsString(claims.firstName()), jwt.getClaimAsString(claims.lastName()))
                .filter(part -> part != null && !part.isBlank())
                .map(String::strip)
                .collect(Collectors.joining(" "));
        if (name.isEmpty()) {
            String email = jwt.getClaimAsString(claims.email());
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
}
