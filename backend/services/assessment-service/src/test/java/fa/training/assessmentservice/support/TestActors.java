package fa.training.assessmentservice.support;

import fa.training.assessmentservice.security.ActorAuthentication;
import fa.training.assessmentservice.security.CurrentActor;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

public final class TestActors {

    public static final String READ = "ASSESSMENT_READ";
    public static final String CREATE = "ASSESSMENT_CREATE";
    public static final String UPDATE = "ASSESSMENT_UPDATE";
    public static final String DELETE = "ASSESSMENT_DELETE";
    public static final String IMPORT = "ASSESSMENT_IMPORT";
    public static final String EXPORT = "ASSESSMENT_EXPORT";
    public static final String TAKE = "ASSESSMENT_TAKE";
    public static final Set<String> ALL = Set.of(READ, CREATE, UPDATE, DELETE, IMPORT, EXPORT, TAKE);

    private TestActors() {
    }

    public static ActorAuthentication student(long userId) {
        return user(userId, "STUDENT", Set.of(TAKE));
    }

    public static ActorAuthentication teacher(long userId) {
        return user(userId, "TEACHER", ALL);
    }

    public static ActorAuthentication user(long userId, String role, Set<String> permissions) {
        return build(userId, null, null, Set.of(role), permissions);
    }

    public static ActorAuthentication guest(UUID participantId, UUID assessmentId) {
        return guest(participantId, assessmentId, 1);
    }

    public static ActorAuthentication guest(UUID participantId, UUID assessmentId, Integer generation) {
        return build(null, participantId, assessmentId, Set.of("GUEST"), Set.of(), generation);
    }

    public static ActorAuthentication build(Long userId, UUID participantId, UUID assessmentScope,
                                            Set<String> roles, Set<String> permissions) {
        return build(userId, participantId, assessmentScope, roles, permissions, null);
    }

    public static ActorAuthentication build(Long userId, UUID participantId, UUID assessmentScope,
                                            Set<String> roles, Set<String> permissions, Integer generation) {
        Jwt jwt = Jwt.withTokenValue("test").header("alg", "none").claim("roles", List.copyOf(roles)).build();
        Set<String> fixedPermissions = Set.copyOf(permissions);
        CurrentActor actor = new CurrentActor(userId, null, roles, () -> fixedPermissions, participantId,
                assessmentScope, generation);
        List<GrantedAuthority> authorities = new ArrayList<>();
        roles.forEach(role -> authorities.add(new SimpleGrantedAuthority("ROLE_" + role)));
        return new ActorAuthentication(actor, jwt, authorities);
    }

    public static CurrentActor actorOf(ActorAuthentication authentication) {
        return (CurrentActor) authentication.getPrincipal();
    }
}
