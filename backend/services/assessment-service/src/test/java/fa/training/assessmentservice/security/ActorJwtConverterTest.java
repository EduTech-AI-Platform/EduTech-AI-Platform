package fa.training.assessmentservice.security;

import fa.training.assessmentservice.domain.AttemptOwner;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.oauth2.jwt.Jwt;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ActorJwtConverterTest {

    private final List<String> lookups = new ArrayList<>();
    private final PermissionResolver resolver = (userId, token) -> {
        lookups.add(userId + "@" + token);
        return Set.of("ASSESSMENT_READ", "ASSESSMENT_TAKE");
    };
    private final ActorJwtConverter converter = new ActorJwtConverter(
            new ActorClaimsProperties("uid", "tenantId", "roles", "pid", "aid", "gen"), resolver);

    private Jwt.Builder token() {
        return Jwt.withTokenValue("raw-token").header("alg", "none").claim("iss", "test");
    }

    @Test
    void aUserTokenGivesTheUserIdAndTheRolesAsLabels() {
        ActorAuthentication authentication = converter.convert(token()
                .claim("uid", 7)
                .claim("roles", List.of("assistant"))
                .build());

        CurrentActor actor = (CurrentActor) authentication.getPrincipal();
        assertEquals(7L, actor.userId());
        assertEquals(new AttemptOwner.User(7L), actor.attemptOwner());
        Set<String> authorities = new HashSet<>();
        authentication.getAuthorities().forEach(a -> authorities.add(a.getAuthority()));
        assertEquals(Set.of("ROLE_ASSISTANT"), authorities);
    }

    @Test
    void permissionsAreLoadedOnlyWhenAskedForAndOnlyOncePerRequest() {
        CurrentActor actor = (CurrentActor) converter.convert(token().claim("uid", 7).build()).getPrincipal();
        assertTrue(lookups.isEmpty(), "converting the token must not call the user service");

        assertTrue(actor.hasPermission("ASSESSMENT_READ"));
        assertFalse(actor.hasPermission("ASSESSMENT_DELETE"));
        assertEquals(Set.of("ASSESSMENT_READ", "ASSESSMENT_TAKE"), actor.permissions());

        assertEquals(List.of("7@raw-token"), lookups);
    }

    @Test
    void aGuestTokenCarriesTheParticipantAndTheAssessmentAndNeverAsksForPermissions() {
        UUID participant = UUID.randomUUID();
        UUID assessment = UUID.randomUUID();

        CurrentActor actor = (CurrentActor) converter.convert(token()
                .claim("roles", List.of("GUEST"))
                .claim("pid", participant.toString())
                .claim("aid", assessment.toString())
                .build()).getPrincipal();

        assertNull(actor.userId());
        assertEquals(participant, actor.participantId());
        assertEquals(assessment, actor.assessmentScope());
        assertEquals(new AttemptOwner.Guest(participant), actor.attemptOwner());
        assertTrue(actor.permissions().isEmpty());
        assertTrue(lookups.isEmpty());
    }

    @Test
    void aMalformedIdIsTreatedAsMissingSoTheTokenHasNoIdentity() {
        CurrentActor actor = (CurrentActor) converter.convert(token()
                .claim("pid", "not-a-uuid")
                .claim("aid", 42)
                .build()).getPrincipal();

        assertNull(actor.participantId());
        assertNull(actor.assessmentScope());
        assertThrows(AccessDeniedException.class, actor::attemptOwner);
    }

    @Test
    void aTokenWithBothOrNeitherIdentityIsRefused() {
        CurrentActor both = (CurrentActor) converter.convert(token()
                .claim("uid", 7).claim("pid", UUID.randomUUID().toString()).build()).getPrincipal();
        CurrentActor neither = (CurrentActor) converter.convert(token().claim("roles", List.of("X")).build()).getPrincipal();

        assertThrows(AccessDeniedException.class, both::attemptOwner);
        assertThrows(AccessDeniedException.class, neither::attemptOwner);
        assertFalse(neither.hasPermission("ASSESSMENT_TAKE"));
    }
}
