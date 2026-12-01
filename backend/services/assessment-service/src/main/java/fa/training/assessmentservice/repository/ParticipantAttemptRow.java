package fa.training.assessmentservice.repository;

import fa.training.assessmentservice.enums.AttemptStatus;
import fa.training.assessmentservice.enums.AttemptSubmitReason;

import java.time.Instant;
import java.util.UUID;

public interface ParticipantAttemptRow {

    UUID getId();

    UUID getParticipantId();

    int getAttemptNumber();

    AttemptStatus getStatus();

    AttemptSubmitReason getSubmitReason();

    Instant getSubmittedAt();
}
