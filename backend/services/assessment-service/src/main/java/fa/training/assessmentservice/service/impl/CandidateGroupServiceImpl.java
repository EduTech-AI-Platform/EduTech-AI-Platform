package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.base.crud.validation.ValidationContext;
import fa.training.assessmentservice.domain.Assessment;
import fa.training.assessmentservice.domain.CandidateGroup;
import fa.training.assessmentservice.domain.CandidateGroupMember;
import fa.training.assessmentservice.dto.request.AddCandidatesRequest;
import fa.training.assessmentservice.dto.request.CreateCandidateGroupRequest;
import fa.training.assessmentservice.dto.response.AddCandidatesResponse;
import fa.training.assessmentservice.dto.response.CandidateAttemptSummary;
import fa.training.assessmentservice.dto.response.CandidateGroupResponse;
import fa.training.assessmentservice.dto.response.CandidateMemberResponse;
import fa.training.assessmentservice.dto.response.CandidateScore;
import fa.training.assessmentservice.enums.AssessmentStatus;
import fa.training.assessmentservice.enums.AttemptStatus;
import fa.training.assessmentservice.enums.GroupPhase;
import fa.training.assessmentservice.enums.InvitationStatus;
import fa.training.assessmentservice.exception.AssessmentConflictException;
import fa.training.assessmentservice.exception.ResourceNotFoundException;
import fa.training.assessmentservice.helper.CandidateGradeLookup;
import fa.training.assessmentservice.helper.CandidateGroupAccess;
import fa.training.assessmentservice.helper.CandidateMemberReader;
import fa.training.assessmentservice.helper.CandidateMemberViews;
import fa.training.assessmentservice.helper.CandidateScoreResolver;
import fa.training.assessmentservice.helper.InvitationTokens;
import fa.training.assessmentservice.repository.AssessmentRepository;
import fa.training.assessmentservice.repository.CandidateGroupMemberRepository;
import fa.training.assessmentservice.repository.CandidateGroupRepository;
import fa.training.assessmentservice.repository.GroupMemberCount;
import fa.training.assessmentservice.repository.ParticipantAttemptRow;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.service.CandidateGroupService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CandidateGroupServiceImpl implements CandidateGroupService {
    private final CandidateGroupRepository groups;
    private final CandidateGroupMemberRepository members;
    private final AssessmentRepository assessments;
    private final CandidateGroupAccess access;
    private final CandidateMemberReader reader;
    private final CandidateMemberViews views;
    private final Clock clock;

    @Override
    @Transactional
    public CandidateGroupResponse create(CurrentActor actor, CreateCandidateGroupRequest request) {
        actor.requireUserId();
        String name = request.name().strip().replaceAll("\\s+", " ");
        String normalized = name.toLowerCase(Locale.ROOT);
        Instant now = clock.instant();

        ValidationContext context = new ValidationContext();
        Assessment assessment = assessments.findById(request.assessmentId()).orElse(null);
        if (assessment == null) {
            context.add("assessmentId", "Assessment not found");
        } else {
            if (assessment.getStatus() != AssessmentStatus.PUBLISHED) {
                context.add("assessmentId", "Only a published assessment can be used for a group");
            }
        }
        if (!request.endsAt().isAfter(request.startsAt())) {
            context.add("endsAt", "The end time must be after the start time");
        } else if (!request.endsAt().isAfter(now)) {
            context.add("endsAt", "The end time must be in the future");
        }
        context.throwIfErrors();

        if (groups.existsByAssessment_IdAndNormalizedName(request.assessmentId(), normalized)) {
            throw new AssessmentConflictException("A group with this name already exists");
        }
        CandidateGroup group = new CandidateGroup();
        group.setName(name);
        group.setNormalizedName(normalized);
        group.setAssessment(assessment);
        group.setStartsAt(request.startsAt());
        group.setEndsAt(request.endsAt());
        group.setOwnerName(actor.displayName());
        group.setAccessToken(InvitationTokens.newToken());
        groups.saveAndFlush(group);
        return toResponse(group, now, 0);
    }

    @Override
    @Transactional(readOnly = true)
    public List<CandidateGroupResponse> list(CurrentActor actor) {
        Instant now = clock.instant();
        List<CandidateGroup> visible = access.canSeeAll(actor)
                ? groups.findFixedWindowGroups()
                : groups.findFixedWindowGroupsByCreator(actor.requireUserId());
        Map<UUID, Long> counts = visible.isEmpty() ? Map.of()
                : members.countByGroupIds(visible.stream().map(CandidateGroup::getId).toList()).stream()
                .collect(Collectors.toMap(GroupMemberCount::getGroupId, GroupMemberCount::getTotal));
        return visible.stream()
                .map(group -> toResponse(group, now, counts.getOrDefault(group.getId(), 0L)))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public CandidateGroupResponse get(CurrentActor actor, UUID id) {
        CandidateGroup group = access.visibleGroup(actor, id);
        return toResponse(group, clock.instant(), members.countByGroupId(id));
    }

    @Override
    @Transactional
    public AddCandidatesResponse addMembers(CurrentActor actor, UUID groupId, AddCandidatesRequest request) {
        CandidateGroup group = access.visibleGroup(actor, groupId);
        access.requireNotEnded(group);

        Set<String> taken = new HashSet<>(members.findEmailsByGroupId(groupId));
        List<CandidateGroupMember> fresh = new ArrayList<>();
        List<AddCandidatesResponse.RowResult> rows = new ArrayList<>();
        int number = 0;
        for (AddCandidatesRequest.Row row : request.candidates()) {
            number++;
            String email = row.email().toLowerCase(Locale.ROOT);
            if (taken.add(email)) {
                CandidateGroupMember member = new CandidateGroupMember();
                member.setGroup(group);
                member.setEmail(email);
                member.setFullName(row.fullName().strip().replaceAll("\\s+", " "));
                fresh.add(member);
                rows.add(new AddCandidatesResponse.RowResult(number, email, AddCandidatesResponse.Outcome.ADDED));
            } else {
                rows.add(new AddCandidatesResponse.RowResult(number, email,
                        AddCandidatesResponse.Outcome.ALREADY_IN_GROUP));
            }
        }
        members.saveAllAndFlush(fresh);
        return new AddCandidatesResponse(fresh.size(), rows.size() - fresh.size(), rows);
    }

    @Override
    public List<CandidateMemberResponse> listMembers(CurrentActor actor, UUID groupId) {
        return views.build(reader.read(actor, groupId));
    }

    @Override
    @Transactional
    public void removeMember(CurrentActor actor, UUID groupId, UUID memberId) {
        CandidateGroup group = access.visibleGroup(actor, groupId);
        CandidateGroupMember member = members.findByIdAndGroupId(memberId, groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Candidate not found in this group"));
        access.requireNotEnded(group);
        if (member.getInvitationStatus() == InvitationStatus.INVITED) {
            throw new AssessmentConflictException("Revoke the invitation before removing an invited candidate");
        }
        members.delete(member);
    }

    private CandidateGroupResponse toResponse(CandidateGroup group, Instant now, long candidateCount) {
        GroupPhase phase = now.isBefore(group.getStartsAt()) ? GroupPhase.UPCOMING
                : now.isBefore(group.getEndsAt()) ? GroupPhase.ONGOING : GroupPhase.ENDED;
        return new CandidateGroupResponse(group.getId(), group.getName(), group.getAssessment().getId(),
                group.getAssessment().getTitle(), group.getStartsAt(), group.getEndsAt(), phase, group.getCreatedBy(),
                group.getOwnerName(), candidateCount, group.getAssessment().getMaxAttempts());
    }
}
