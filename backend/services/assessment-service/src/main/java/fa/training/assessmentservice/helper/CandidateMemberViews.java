package fa.training.assessmentservice.helper;

import fa.training.assessmentservice.dto.response.CandidateAttemptSummary;
import fa.training.assessmentservice.dto.response.CandidateMemberResponse;
import fa.training.assessmentservice.dto.response.CandidateScore;
import fa.training.assessmentservice.enums.AttemptStatus;
import fa.training.assessmentservice.repository.ParticipantAttemptRow;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class CandidateMemberViews {
    private final CandidateGradeLookup gradeLookup;

    public List<CandidateMemberResponse> build(CandidateMemberReader.Snapshot snapshot) {
        Map<UUID, UUID> finishedAttempt = new HashMap<>();
        snapshot.attemptsByMember().forEach((memberId, rows) -> latestFinished(rows)
                .ifPresent(attemptId -> finishedAttempt.put(memberId, attemptId)));
        CandidateGradeLookup.Grades grades = gradeLookup.find(snapshot.assessmentId(), finishedAttempt.values());
        return snapshot.members().stream()
                .map(member -> {
                    List<ParticipantAttemptRow> rows = snapshot.attemptsByMember().getOrDefault(member.getId(), List.of());
                    CandidateScore score = CandidateScoreResolver.resolve(finishedAttempt.get(member.getId()), grades);
                    return CandidateMemberResponse.from(member, summarize(rows), score);
                })
                .toList();
    }

    private static Optional<UUID> latestFinished(List<ParticipantAttemptRow> rows) {
        return rows.stream()
                .filter(row -> row.getStatus() == AttemptStatus.SUBMITTED)
                .max(Comparator.comparingInt(ParticipantAttemptRow::getAttemptNumber))
                .map(ParticipantAttemptRow::getId);
    }

    private static CandidateAttemptSummary summarize(List<ParticipantAttemptRow> rows) {
        ParticipantAttemptRow latest = rows.stream()
                .max(Comparator.comparingInt(ParticipantAttemptRow::getAttemptNumber))
                .orElse(null);
        if (latest == null) {
            return CandidateAttemptSummary.NONE;
        }
        Instant lastSubmittedAt = rows.stream()
                .map(ParticipantAttemptRow::getSubmittedAt)
                .filter(Objects::nonNull)
                .max(Comparator.naturalOrder())
                .orElse(null);
        return new CandidateAttemptSummary(rows.size(), latest.getStatus(), latest.getSubmitReason(), lastSubmittedAt);
    }
}
