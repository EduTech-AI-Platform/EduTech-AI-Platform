package org.example.gradingservice.helper;

import org.example.gradingservice.config.ReviewAuthProperties;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import java.util.Set;
import java.util.UUID;

/** Explicit local-only account linkage to one existing sample participant, never supplied by a request. */
public final class DemoParticipantBindingValidator {
    private static final UUID ASSESSMENT = UUID.fromString("e0121220-0000-4000-8000-000000000100");
    private static final Set<UUID> PARTICIPANTS = Set.of(
            UUID.fromString("e0121220-0000-4000-8000-000000000211"),
            UUID.fromString("e0121220-0000-4000-8000-000000000212"));
    private DemoParticipantBindingValidator() { }

    public static UUID resolve(ReviewAuthProperties.Account account, ReviewAuthProperties properties, Environment environment) {
        UUID participant = account.getDevParticipantId();
        if (!environment.acceptsProfiles(Profiles.of("dev & local-demo"))
                || !environment.getProperty("app.review.demo-submissions.enabled", Boolean.class, false)
                || !Long.valueOf(122L).equals(account.getTenantId()) || !PARTICIPANTS.contains(participant)
                || !Set.of(ASSESSMENT).equals(account.getAssessmentIds())
                || properties.getAccounts().values().stream()
                        .filter(other -> other != null && participant.equals(other.getDevParticipantId())).count() != 1) {
            throw new OAuth2AuthenticationException(new OAuth2Error("access_denied"),
                    "Sample participant binding requires dev/local-demo and a unique tenant122 sample account mapping");
        }
        return participant;
    }
}
