package fa.training.assessmentservice.dto.response;

import fa.training.assessmentservice.enums.GroupPhase;
import fa.training.assessmentservice.enums.InviteLinkStatus;

import java.time.Instant;
import java.util.UUID;

public record InviteLinkResponse(
        UUID id,
        UUID assessmentId,
        String assessmentTitle,
        String name,
        InviteLinkStatus status,
        GroupPhase phase,
        String link,
        String accessCode,
        Instant startsAt,
        Instant endsAt,
        int maxParticipants,
        long participantCount,
        Long ownerUserId,
        String ownerName
) {
}
