package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.domain.Assessment;
import fa.training.assessmentservice.domain.CandidateGroup;
import fa.training.assessmentservice.domain.CandidateGroupMember;
import fa.training.assessmentservice.dto.request.JoinInviteLinkRequest;
import fa.training.assessmentservice.dto.response.GuestEnterResponse;
import fa.training.assessmentservice.dto.response.InviteLinkPreviewResponse;
import fa.training.assessmentservice.enums.AssessmentStatus;
import fa.training.assessmentservice.enums.GroupPhase;
import fa.training.assessmentservice.enums.InvitationStatus;
import fa.training.assessmentservice.enums.InviteLinkStatus;
import fa.training.assessmentservice.exception.AssessmentConflictException;
import fa.training.assessmentservice.exception.ResourceNotFoundException;
import fa.training.assessmentservice.helper.GuestSessionWindow;
import fa.training.assessmentservice.helper.InvitationLinks;
import fa.training.assessmentservice.repository.CandidateGroupMemberRepository;
import fa.training.assessmentservice.repository.CandidateGroupRepository;
import fa.training.assessmentservice.service.GuestEntryService;
import fa.training.assessmentservice.service.InviteLinkJoinService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class InviteLinkJoinServiceImpl implements InviteLinkJoinService {
    private static final String INVALID_LINK = "This link is not valid or the exam session has ended";

    private final CandidateGroupRepository links;
    private final CandidateGroupMemberRepository members;
    private final GuestEntryService guestEntry;
    private final GuestSessionWindow window;
    private final InvitationLinks invitations;
    private final TransactionTemplate transaction;
    private final Clock clock;

    @Override
    public InviteLinkPreviewResponse preview(String token) {
        Instant now = clock.instant();
        CandidateGroup link = links.findWithAssessmentByAccessToken(token.strip())
                .filter(found -> isJoinable(found, now))
                .orElseThrow(() -> new ResourceNotFoundException(INVALID_LINK));
        Assessment assessment = link.getAssessment();
        GroupPhase phase = window.hasStarted(link, now) ? GroupPhase.ONGOING : GroupPhase.UPCOMING;
        return new InviteLinkPreviewResponse(assessment.getTitle(), assessment.getDurationMinutes(),
                assessment.getMaxAttempts(), window.startsAt(link), window.endsAt(link), phase, now);
    }

    @Override
    public GuestEnterResponse join(JoinInviteLinkRequest request) {
        UUID memberId = transaction.execute(status -> enroll(request));
        CandidateGroupMember member = members.findWithGroupById(memberId)
                .orElseThrow(() -> new ResourceNotFoundException(INVALID_LINK));
        return guestEntry.open(member);
    }

    private UUID enroll(JoinInviteLinkRequest request) {
        Instant now = clock.instant();
        CandidateGroup link = links.findLockedByAccessToken(request.token())
                .filter(found -> isJoinable(found, now))
                .orElseThrow(() -> new ResourceNotFoundException(INVALID_LINK));
        if (!window.hasStarted(link, now)) {
            throw new AssessmentConflictException("This link is not open yet");
        }

        String email = request.email().toLowerCase(Locale.ROOT);
        CandidateGroupMember member = members.findByGroupIdAndEmail(link.getId(), email).orElse(null);
        if (member == null) {
            if (members.countByGroupId(link.getId()) >= link.getMaxParticipants()) {
                throw new AssessmentConflictException("This link has reached its limit of "
                        + link.getMaxParticipants() + " participants");
            }
            member = new CandidateGroupMember();
            member.setGroup(link);
            member.setEmail(email);
            member.setFullName(request.fullName().replaceAll("\\s+", " "));
        } else if (member.getInvitationStatus() == InvitationStatus.REVOKED) {
            throw new AssessmentConflictException("Your access to this exam has been withdrawn");
        }
        Instant expiresAt = link.getEndsAt() != null ? link.getEndsAt() : window.tokenExpiresAt(link, now);
        invitations.beginSession(member, expiresAt, now);
        return members.saveAndFlush(member).getId();
    }

    private boolean isJoinable(CandidateGroup link, Instant now) {
        return link.getStatus() == InviteLinkStatus.ACTIVE
                && link.getAssessment().getStatus() == AssessmentStatus.PUBLISHED
                && !window.hasEnded(link, now);
    }
}
