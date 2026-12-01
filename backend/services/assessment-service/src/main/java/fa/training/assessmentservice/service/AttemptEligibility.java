package fa.training.assessmentservice.service;

import fa.training.assessmentservice.security.CurrentActor;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface AttemptEligibility {

    Optional<Instant> admit(CurrentActor actor, UUID assessmentId);

    void verifySession(CurrentActor actor, UUID assessmentId);
}
