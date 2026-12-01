package fa.training.assessmentservice.dto.response;

import fa.training.assessmentservice.enums.GroupPhase;

import java.time.Instant;

public record InviteLinkPreviewResponse(
        String assessmentTitle,
        int durationMinutes,
        int maxAttempts,
        Instant startsAt,
        Instant endsAt,
        GroupPhase phase,
        Instant serverTime
) {
}
