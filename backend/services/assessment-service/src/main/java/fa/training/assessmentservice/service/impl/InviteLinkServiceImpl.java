package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.base.crud.validation.ValidationContext;
import fa.training.assessmentservice.config.InvitationProperties;
import fa.training.assessmentservice.domain.Assessment;
import fa.training.assessmentservice.domain.CandidateGroup;
import fa.training.assessmentservice.dto.request.CreateInviteLinkRequest;
import fa.training.assessmentservice.dto.response.CandidateMemberResponse;
import fa.training.assessmentservice.dto.response.InviteLinkResponse;
import fa.training.assessmentservice.enums.AssessmentStatus;
import fa.training.assessmentservice.enums.GroupPhase;
import fa.training.assessmentservice.enums.InviteLinkStatus;
import fa.training.assessmentservice.exception.AssessmentConflictException;
import fa.training.assessmentservice.exception.ResourceNotFoundException;
import fa.training.assessmentservice.helper.CandidateGroupAccess;
import fa.training.assessmentservice.helper.CandidateMemberReader;
import fa.training.assessmentservice.helper.CandidateMemberViews;
import fa.training.assessmentservice.helper.InvitationTokens;
import fa.training.assessmentservice.repository.AssessmentRepository;
import fa.training.assessmentservice.repository.CandidateGroupMemberRepository;
import fa.training.assessmentservice.repository.CandidateGroupRepository;
import fa.training.assessmentservice.repository.GroupMemberCount;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.service.InviteLinkService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class InviteLinkServiceImpl implements InviteLinkService {
    private static final int DEFAULT_CAPACITY = 500;

    private final CandidateGroupRepository links;
    private final CandidateGroupMemberRepository members;
    private final CandidateMemberReader reader;
    private final CandidateMemberViews views;
    private final AssessmentRepository assessments;
    private final CandidateGroupAccess access;
    private final InvitationProperties properties;
    private final Clock clock;

    @Override
    @Transactional
    public InviteLinkResponse create(CurrentActor actor, UUID assessmentId, CreateInviteLinkRequest request) {
        actor.requireUserId();
        Assessment assessment = requireAssessment(assessmentId);
        String name = request.name().strip().replaceAll("\\s+", " ");
        String normalized = name.toLowerCase(Locale.ROOT);
        Instant now = clock.instant();

        ValidationContext context = new ValidationContext();
        if (assessment.getStatus() != AssessmentStatus.PUBLISHED) {
            context.add("assessmentId", "Only a published assessment can have invite links");
        }
        if (request.startsAt() != null && request.endsAt() != null && !request.endsAt().isAfter(request.startsAt())) {
            context.add("endsAt", "The end time must be after the start time");
        } else if (request.endsAt() != null && !request.endsAt().isAfter(now)) {
            context.add("endsAt", "The end time must be in the future");
        }
        context.throwIfErrors();

        if (links.existsByAssessment_IdAndNormalizedName(assessmentId, normalized)) {
            throw new AssessmentConflictException("A link with this name already exists for this assessment");
        }
        CandidateGroup link = new CandidateGroup();
        link.setName(name);
        link.setNormalizedName(normalized);
        link.setAssessment(assessment);
        link.setStartsAt(request.startsAt());
        link.setEndsAt(request.endsAt());
        link.setMaxParticipants(request.maxParticipants() == null ? DEFAULT_CAPACITY : request.maxParticipants());
        link.setAccessToken(InvitationTokens.newToken());
        link.setOwnerName(actor.displayName());
        links.saveAndFlush(link);
        return toResponse(link, now, 0);
    }

    @Override
    @Transactional(readOnly = true)
    public List<InviteLinkResponse> list(CurrentActor actor, UUID assessmentId) {
        requireAssessment(assessmentId);
        Instant now = clock.instant();
        List<CandidateGroup> visible = access.canSeeAll(actor)
                ? links.findByAssessment_IdOrderByCreatedAtDesc(assessmentId)
                : links.findByAssessment_IdAndCreatedByOrderByCreatedAtDesc(assessmentId, actor.requireUserId());
        Map<UUID, Long> counts = visible.isEmpty() ? Map.of()
                : members.countByGroupIds(visible.stream().map(CandidateGroup::getId).toList()).stream()
                .collect(Collectors.toMap(GroupMemberCount::getGroupId, GroupMemberCount::getTotal));
        return visible.stream()
                .map(link -> toResponse(link, now, counts.getOrDefault(link.getId(), 0L)))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public InviteLinkResponse get(CurrentActor actor, UUID assessmentId, UUID id) {
        CandidateGroup link = access.visibleLink(actor, assessmentId, id);
        return toResponse(link, clock.instant(), members.countByGroupId(id));
    }

    @Override
    @Transactional
    public InviteLinkResponse revoke(CurrentActor actor, UUID assessmentId, UUID id) {
        CandidateGroup link = access.visibleLink(actor, assessmentId, id);
        if (link.getStatus() != InviteLinkStatus.REVOKED) {
            link.setStatus(InviteLinkStatus.REVOKED);
            links.saveAndFlush(link);
        }
        return toResponse(link, clock.instant(), members.countByGroupId(id));
    }

    @Override
    public List<CandidateMemberResponse> participants(CurrentActor actor, UUID assessmentId, UUID id) {
        CandidateGroup link = access.visibleLink(actor, assessmentId, id);
        return views.build(reader.read(link));
    }

    private Assessment requireAssessment(UUID assessmentId) {
        return assessments.findById(assessmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment not found"));
    }

    private InviteLinkResponse toResponse(CandidateGroup link, Instant now, long participantCount) {
        return new InviteLinkResponse(link.getId(), link.getAssessment().getId(), link.getAssessment().getTitle(),
                link.getName(), link.getStatus(), phase(link, now), properties.joinLink(link.getAccessToken()),
                link.getAccessToken(), link.getStartsAt(), link.getEndsAt(), link.getMaxParticipants(),
                participantCount, link.getCreatedBy(), link.getOwnerName());
    }

    private static GroupPhase phase(CandidateGroup link, Instant now) {
        if (link.getStatus() == InviteLinkStatus.REVOKED) {
            return GroupPhase.ENDED;
        }
        if (link.getStartsAt() != null && now.isBefore(link.getStartsAt())) {
            return GroupPhase.UPCOMING;
        }
        if (link.getEndsAt() != null && !now.isBefore(link.getEndsAt())) {
            return GroupPhase.ENDED;
        }
        return GroupPhase.ONGOING;
    }
}
