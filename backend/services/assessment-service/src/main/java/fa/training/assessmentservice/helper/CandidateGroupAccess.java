package fa.training.assessmentservice.helper;

import fa.training.assessmentservice.domain.CandidateGroup;
import fa.training.assessmentservice.enums.InviteLinkStatus;
import fa.training.assessmentservice.exception.AssessmentConflictException;
import fa.training.assessmentservice.exception.ResourceNotFoundException;
import fa.training.assessmentservice.repository.CandidateGroupRepository;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.security.PermissionProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class CandidateGroupAccess {
    private final CandidateGroupRepository groups;
    private final PermissionProperties permissions;
    private final Clock clock;

    public boolean canSeeAll(CurrentActor actor) {
        return actor.hasPermission(permissions.groupViewAll());
    }

    public void requireCanSeeMembersOf(CurrentActor actor, CandidateGroup group) {
        if (!canSeeAll(actor) && !actor.requireUserId().equals(group.getCreatedBy())) {
            throw new ResourceNotFoundException("Attempt not found");
        }
    }

    public CandidateGroup visibleGroup(CurrentActor actor, UUID id) {
        return groups.findById(id)
                .filter(CandidateGroup::hasFixedWindow)
                .filter(found -> canSeeAll(actor) || actor.requireUserId().equals(found.getCreatedBy()))
                .orElseThrow(() -> new ResourceNotFoundException("Group not found"));
    }

    public CandidateGroup visibleLink(CurrentActor actor, UUID assessmentId, UUID id) {
        return groups.findById(id)
                .filter(found -> found.getAssessment().getId().equals(assessmentId))
                .filter(found -> canSeeAll(actor) || actor.requireUserId().equals(found.getCreatedBy()))
                .orElseThrow(() -> new ResourceNotFoundException("Invite link not found"));
    }

    public void requireNotEnded(CandidateGroup group) {
        if (group.getStatus() == InviteLinkStatus.REVOKED) {
            throw new AssessmentConflictException("This group has been revoked, so its candidates can no longer be changed");
        }
        if (!clock.instant().isBefore(group.getEndsAt())) {
            throw new AssessmentConflictException("This group has ended, so its candidates can no longer be changed");
        }
    }
}
