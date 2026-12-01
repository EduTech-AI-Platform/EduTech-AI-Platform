package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.config.InvitationMailProperties;
import fa.training.assessmentservice.domain.CandidateGroup;
import fa.training.assessmentservice.domain.CandidateGroupMember;
import fa.training.assessmentservice.dto.request.IssueInvitationsRequest;
import fa.training.assessmentservice.dto.request.SendInvitationsRequest;
import fa.training.assessmentservice.dto.response.IssueInvitationsResponse;
import fa.training.assessmentservice.dto.response.SendInvitationsResponse;
import fa.training.assessmentservice.enums.InvitationStatus;
import fa.training.assessmentservice.exception.AssessmentConflictException;
import fa.training.assessmentservice.exception.BadRequestException;
import fa.training.assessmentservice.exception.ResourceNotFoundException;
import fa.training.assessmentservice.helper.CandidateGroupAccess;
import fa.training.assessmentservice.helper.InvitationLinks;
import fa.training.assessmentservice.repository.CandidateGroupMemberRepository;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.service.CandidateInvitationService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CandidateInvitationServiceImpl implements CandidateInvitationService {
    private final CandidateGroupMemberRepository members;
    private final CandidateGroupAccess access;
    private final InvitationLinks links;
    private final InvitationMailProperties mail;
    private final Clock clock;

    @Override
    @Transactional
    public IssueInvitationsResponse issue(CurrentActor actor, UUID groupId, IssueInvitationsRequest request) {
        CandidateGroup group = access.visibleGroup(actor, groupId);
        access.requireNotEnded(group);

        Map<UUID, CandidateGroupMember> chosen = loadChosen(groupId, request.memberIds());
        Instant now = now();
        List<IssueInvitationsResponse.Issued> issued = new ArrayList<>();
        for (CandidateGroupMember member : chosen.values()) {
            String link = links.renew(member, group, now);
            member.resetEmail();
            issued.add(new IssueInvitationsResponse.Issued(member.getId(), member.getFullName(), member.getEmail(),
                    link, group.getEndsAt()));
        }
        members.saveAllAndFlush(chosen.values());
        return new IssueInvitationsResponse(issued);
    }

    @Override
    @Transactional
    public SendInvitationsResponse requestEmails(CurrentActor actor, UUID groupId, SendInvitationsRequest request) {
        CandidateGroup group = access.visibleGroup(actor, groupId);
        access.requireNotEnded(group);

        String zone = resolveZone(request.timeZone());
        Map<UUID, CandidateGroupMember> chosen = loadChosen(groupId, request.memberIds());
        Instant now = now();
        chosen.values().forEach(member -> member.requestEmail(now, zone));
        members.saveAllAndFlush(chosen.values());
        return new SendInvitationsResponse(chosen.size());
    }

    @Override
    @Transactional
    public void revoke(CurrentActor actor, UUID groupId, UUID memberId) {
        CandidateGroup group = access.visibleGroup(actor, groupId);
        CandidateGroupMember member = members.findByIdAndGroupId(memberId, groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Candidate not found in this group"));
        access.requireNotEnded(group);
        if (member.getInvitationStatus() != InvitationStatus.INVITED) {
            throw new AssessmentConflictException("Only an invited candidate can be revoked");
        }
        member.setInvitationStatus(InvitationStatus.REVOKED);
        member.setInvitationTokenHash(null);
        member.setInvitationExpiresAt(null);
        member.resetEmail();
        members.saveAndFlush(member);
    }

    private Map<UUID, CandidateGroupMember> loadChosen(UUID groupId, Collection<UUID> requested) {
        Set<UUID> ids = new LinkedHashSet<>(requested);
        Map<UUID, CandidateGroupMember> found = members.findByGroupIdAndIdIn(groupId, ids).stream()
                .collect(Collectors.toMap(CandidateGroupMember::getId, Function.identity()));
        if (found.size() != ids.size()) {
            throw new BadRequestException("Some of the selected candidates do not belong to this group");
        }
        Map<UUID, CandidateGroupMember> ordered = new LinkedHashMap<>();
        ids.forEach(id -> ordered.put(id, found.get(id)));
        return ordered;
    }

    private String resolveZone(String requested) {
        String zone = requested == null || requested.isBlank() ? mail.defaultTimeZone() : requested.strip();
        try {
            return ZoneId.of(zone).getId();
        } catch (DateTimeException ex) {
            throw new BadRequestException("Unknown time zone: " + zone);
        }
    }

    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MICROS);
    }
}
