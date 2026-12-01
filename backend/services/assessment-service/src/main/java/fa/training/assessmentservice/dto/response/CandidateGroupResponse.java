package fa.training.assessmentservice.dto.response;

import fa.training.assessmentservice.enums.GroupPhase;

import java.time.Instant;
import java.util.UUID;

public record CandidateGroupResponse(
        UUID id,
        String name,
        UUID assessmentId,
        String assessmentTitle,
        Instant startsAt,
        Instant endsAt,
        GroupPhase phase,
        Long ownerUserId,
        String ownerName,
        long candidateCount,
        Integer maxAttempts
) {
}
