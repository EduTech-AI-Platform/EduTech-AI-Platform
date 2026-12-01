package fa.training.assessmentservice.helper;

import fa.training.assessmentservice.config.AttemptProperties;
import fa.training.assessmentservice.config.GuestProperties;
import fa.training.assessmentservice.domain.CandidateGroup;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;

@Component
@RequiredArgsConstructor
public class GuestSessionWindow {
    private final AttemptProperties attemptProperties;
    private final GuestProperties guestProperties;

    public Instant startsAt(CandidateGroup group) {
        return group.getStartsAt();
    }

    public Instant endsAt(CandidateGroup group) {
        return group.getEndsAt();
    }

    public boolean hasStarted(CandidateGroup group, Instant now) {
        Instant start = startsAt(group);
        return start == null || !now.isBefore(start);
    }

    public boolean hasEnded(CandidateGroup group, Instant now) {
        Instant end = endsAt(group);
        return end != null && !now.isBefore(end);
    }

    public Instant tokenExpiresAt(CandidateGroup group, Instant now) {
        Duration slack = attemptProperties.submitGrace().plus(guestProperties.tokenMargin());
        if (group.getEndsAt() != null) {
            return group.getEndsAt().plus(slack);
        }
        return now.plus(guestProperties.openLinkSession());
    }
}
