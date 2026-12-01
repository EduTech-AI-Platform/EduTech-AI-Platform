package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.domain.Assessment;
import fa.training.assessmentservice.domain.AttemptOwner;
import fa.training.assessmentservice.domain.CandidateGroup;
import fa.training.assessmentservice.domain.CandidateGroupMember;
import fa.training.assessmentservice.dto.response.GuestEnterResponse;
import fa.training.assessmentservice.enums.AssessmentStatus;
import fa.training.assessmentservice.enums.AttemptStatus;
import fa.training.assessmentservice.enums.GroupPhase;
import fa.training.assessmentservice.enums.InvitationStatus;
import fa.training.assessmentservice.enums.InviteLinkStatus;
import fa.training.assessmentservice.exception.ResourceNotFoundException;
import fa.training.assessmentservice.helper.GuestSessionWindow;
import fa.training.assessmentservice.helper.InvitationTokens;
import fa.training.assessmentservice.repository.AssessmentAttemptRepository;
import fa.training.assessmentservice.repository.CandidateGroupMemberRepository;
import fa.training.assessmentservice.service.GuestEntryService;
import fa.training.assessmentservice.service.GuestTokenClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Instant;

@Slf4j
@Service
@RequiredArgsConstructor
public class GuestEntryServiceImpl implements GuestEntryService {
    private static final String INVALID_LINK = "This link is not valid or the exam session has ended";

    private final CandidateGroupMemberRepository members;
    private final AssessmentAttemptRepository attempts;
    private final GuestTokenClient tokens;
    private final GuestSessionWindow window;
    private final Clock clock;

    @Override
    public GuestEnterResponse enter(String token) {
        Instant now = clock.instant();
        CandidateGroupMember member = members.findWithGroupByTokenHash(InvitationTokens.hash(token.strip()))
                .filter(found -> found.getInvitationStatus() == InvitationStatus.INVITED)
                .filter(found -> !window.hasEnded(found.getGroup(), now))
                .filter(found -> found.getGroup().getAssessment().getStatus() == AssessmentStatus.PUBLISHED)
                .filter(found -> found.getGroup().getStatus() == InviteLinkStatus.ACTIVE)
                .orElseThrow(() -> new ResourceNotFoundException(INVALID_LINK));
        return open(member);
    }

    @Override
    public GuestEnterResponse open(CandidateGroupMember member) {
        Instant now = clock.instant();
        CandidateGroup group = member.getGroup();
        Assessment assessment = group.getAssessment();

        GuestTokenClient.IssuedToken issued = tokens.issue(new GuestTokenClient.Request(
                member.getId(), assessment.getId(), member.getInvitationCount(), window.tokenExpiresAt(group, now)));

        String ownerKey = new AttemptOwner.Guest(member.getId()).key();
        int used = attempts.countByAssessment_IdAndOwnerKey(assessment.getId(), ownerKey);
        boolean inProgress = attempts
                .findFirstByAssessment_IdAndOwnerKeyAndStatus(assessment.getId(), ownerKey, AttemptStatus.IN_PROGRESS)
                .filter(attempt -> now.isBefore(attempt.getDeadlineAt()))
                .isPresent();
        GroupPhase phase = window.hasStarted(group, now) ? GroupPhase.ONGOING : GroupPhase.UPCOMING;

        log.info("Guest {} entered group {}", member.getId(), group.getId());
        return new GuestEnterResponse(issued.accessToken(), issued.expiresAt(), now, assessment.getId(),
                assessment.getTitle(), assessment.getDurationMinutes(), member.getFullName(),
                window.startsAt(group), window.endsAt(group), phase, assessment.getMaxAttempts(), used, inProgress);
    }
}
