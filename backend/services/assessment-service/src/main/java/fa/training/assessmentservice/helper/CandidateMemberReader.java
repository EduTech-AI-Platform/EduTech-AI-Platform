package fa.training.assessmentservice.helper;

import fa.training.assessmentservice.domain.CandidateGroup;
import fa.training.assessmentservice.domain.CandidateGroupMember;
import fa.training.assessmentservice.repository.AssessmentAttemptRepository;
import fa.training.assessmentservice.repository.CandidateGroupMemberRepository;
import fa.training.assessmentservice.repository.ParticipantAttemptRow;
import fa.training.assessmentservice.security.CurrentActor;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class CandidateMemberReader {
    private final CandidateGroupAccess access;
    private final CandidateGroupMemberRepository members;
    private final AssessmentAttemptRepository attempts;

    public record Snapshot(UUID assessmentId, List<CandidateGroupMember> members,
                           Map<UUID, List<ParticipantAttemptRow>> attemptsByMember) {
    }

    @Transactional(readOnly = true)
    public Snapshot read(CurrentActor actor, UUID groupId) {
        return read(access.visibleGroup(actor, groupId));
    }

    @Transactional(readOnly = true)
    public Snapshot read(CandidateGroup group) {
        UUID assessmentId = group.getAssessment().getId();
        List<CandidateGroupMember> found = members.findByGroupIdOrderByFullNameAscEmailAsc(group.getId());
        Map<UUID, List<ParticipantAttemptRow>> attemptsByMember = found.isEmpty() ? Map.of()
                : attempts.findRowsByAssessmentAndParticipants(assessmentId,
                        found.stream().map(CandidateGroupMember::getId).toList()).stream()
                .collect(Collectors.groupingBy(ParticipantAttemptRow::getParticipantId));
        return new Snapshot(assessmentId, found, attemptsByMember);
    }
}
