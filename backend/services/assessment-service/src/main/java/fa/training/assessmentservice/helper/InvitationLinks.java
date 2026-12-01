package fa.training.assessmentservice.helper;

import fa.training.assessmentservice.config.InvitationProperties;
import fa.training.assessmentservice.domain.CandidateGroup;
import fa.training.assessmentservice.domain.CandidateGroupMember;
import fa.training.assessmentservice.enums.InvitationStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Instant;

@Component
@RequiredArgsConstructor
public class InvitationLinks {
    private final InvitationProperties properties;

    public String renew(CandidateGroupMember member, CandidateGroup group, Instant now) {
        String token = InvitationTokens.newToken();
        member.setInvitationTokenHash(InvitationTokens.hash(token));
        member.setInvitationStatus(InvitationStatus.INVITED);
        member.setInvitedAt(now);
        member.setInvitationExpiresAt(group.getEndsAt());
        member.setInvitationCount(member.getInvitationCount() + 1);
        return properties.joinLink(token);
    }

    public void beginSession(CandidateGroupMember member, Instant expiresAt, Instant now) {
        member.setInvitationTokenHash(InvitationTokens.hash(InvitationTokens.newToken()));
        member.setInvitationStatus(InvitationStatus.INVITED);
        member.setInvitedAt(now);
        member.setInvitationExpiresAt(expiresAt);
        member.setInvitationCount(member.getInvitationCount() + 1);
    }
}
