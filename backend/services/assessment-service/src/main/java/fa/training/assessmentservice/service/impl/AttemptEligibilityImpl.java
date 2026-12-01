package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.domain.AttemptOwner;
import fa.training.assessmentservice.domain.CandidateGroup;
import fa.training.assessmentservice.domain.CandidateGroupMember;
import fa.training.assessmentservice.enums.InvitationStatus;
import fa.training.assessmentservice.enums.InviteLinkStatus;
import fa.training.assessmentservice.exception.AssessmentConflictException;
import fa.training.assessmentservice.helper.GuestSessionWindow;
import fa.training.assessmentservice.repository.CandidateGroupMemberRepository;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.security.PermissionProperties;
import fa.training.assessmentservice.service.AttemptEligibility;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class AttemptEligibilityImpl implements AttemptEligibility {

    private final PermissionProperties permissions;
    private final CandidateGroupMemberRepository members;
    private final GuestSessionWindow window;
    private final Clock clock;

    @Override
    public Optional<Instant> admit(CurrentActor actor, UUID assessmentId) {
        return switch (actor.attemptOwner()) {
            case AttemptOwner.User user -> {
                if (!actor.hasPermission(permissions.take())) {
                    throw new AccessDeniedException("Missing permission " + permissions.take());
                }
                yield Optional.empty();
            }
            case AttemptOwner.Guest guest -> {
                CandidateGroup group = invitedGroup(actor, guest, assessmentId);
                Instant now = clock.instant();
                if (!window.hasStarted(group, now)) {
                    throw new AssessmentConflictException("The exam session has not started yet");
                }
                if (window.hasEnded(group, now)) {
                    throw new AssessmentConflictException("The exam session has ended");
                }
                yield Optional.ofNullable(window.endsAt(group));
            }
        };
    }

    @Override
    public void verifySession(CurrentActor actor, UUID assessmentId) {
        if (actor.attemptOwner() instanceof AttemptOwner.Guest guest) {
            invitedGroup(actor, guest, assessmentId);
        }
    }

    private CandidateGroup invitedGroup(CurrentActor actor, AttemptOwner.Guest guest, UUID assessmentId) {
        if (!assessmentId.equals(actor.assessmentScope())) {
            throw new AccessDeniedException("The guest token is not valid for this assessment");
        }
        CandidateGroupMember member = members.findWithGroupById(guest.participantId())
                .filter(found -> found.getInvitationStatus() == InvitationStatus.INVITED)
                .filter(found -> Objects.equals(actor.invitationGeneration(), found.getInvitationCount()))
                .filter(found -> found.getGroup().getAssessment().getId().equals(assessmentId))
                .filter(found -> found.getGroup().getStatus() == InviteLinkStatus.ACTIVE)
                .orElseThrow(() -> new AccessDeniedException("The invitation is no longer valid"));
        return member.getGroup();
    }
}
