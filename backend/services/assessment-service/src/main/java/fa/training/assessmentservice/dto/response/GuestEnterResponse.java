package fa.training.assessmentservice.dto.response;

import fa.training.assessmentservice.enums.GroupPhase;

import java.time.Instant;
import java.util.UUID;

public record GuestEnterResponse(
        String accessToken,
        Instant accessTokenExpiresAt,
        Instant serverTime,
        UUID assessmentId,
        String assessmentTitle,
        int durationMinutes,
        String candidateName,
        Instant startsAt,
        Instant endsAt,
        GroupPhase phase,
        int maxAttempts,
        int attemptsUsed,
        boolean attemptInProgress
) {
}
