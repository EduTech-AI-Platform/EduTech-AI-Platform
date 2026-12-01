package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.domain.Assessment;
import fa.training.assessmentservice.dto.response.CandidateAssessmentOverview;
import fa.training.assessmentservice.enums.AssessmentStatus;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.helper.CandidateGroupAccess;
import fa.training.assessmentservice.repository.CandidateOverviewRepository;
import fa.training.assessmentservice.repository.CandidateOverviewRepository.AttemptTotals;
import fa.training.assessmentservice.repository.CandidateOverviewRepository.JoinedTotals;
import fa.training.assessmentservice.repository.CandidateOverviewRepository.LinkTotals;
import fa.training.assessmentservice.repository.CandidateOverviewRepository.QuestionTotals;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.service.CandidateOverviewService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CandidateOverviewServiceImpl implements CandidateOverviewService {
    private static final int MAX_ASSESSMENTS = 500;
    private static final Set<AssessmentStatus> LISTED = Set.of(AssessmentStatus.PUBLISHED, AssessmentStatus.CLOSED);

    private final CandidateOverviewRepository overview;
    private final CandidateGroupAccess access;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public List<CandidateAssessmentOverview> assessments(CurrentActor actor) {
        boolean seeAll = access.canSeeAll(actor);
        Long userId = seeAll ? 0L : actor.requireUserId();
        Instant now = clock.instant();

        List<Assessment> found = overview.findAssessments(LISTED, PageRequest.of(0, MAX_ASSESSMENTS));
        if (found.isEmpty()) {
            return List.of();
        }
        Map<UUID, LinkTotals> links = overview.linkTotals(seeAll, userId, now).stream()
                .collect(Collectors.toMap(LinkTotals::getAssessmentId, Function.identity()));
        Map<UUID, JoinedTotals> joined = overview.joinedTotals(seeAll, userId).stream()
                .collect(Collectors.toMap(JoinedTotals::getAssessmentId, Function.identity()));
        Map<UUID, AttemptTotals> attempts = overview.attemptTotals(seeAll, userId).stream()
                .collect(Collectors.toMap(AttemptTotals::getAssessmentId, Function.identity()));
        Map<UUID, Map<QuestionType, Integer>> questions = new java.util.HashMap<>();
        for (QuestionTotals row : overview.questionTotals(found.stream().map(Assessment::getId).toList())) {
            questions.computeIfAbsent(row.getAssessmentId(), id -> new EnumMap<>(QuestionType.class))
                    .put(row.getType(), (int) row.getTotal());
        }

        return found.stream().map(assessment -> {
            LinkTotals linkRow = links.get(assessment.getId());
            JoinedTotals joinedRow = joined.get(assessment.getId());
            AttemptTotals attemptRow = attempts.get(assessment.getId());
            Map<QuestionType, Integer> byType = questions.getOrDefault(assessment.getId(), Map.of());
            return new CandidateAssessmentOverview(assessment.getId(), assessment.getTitle(), assessment.getType(),
                    assessment.getVersionNumber(), assessment.getStatus(), assessment.getDurationMinutes(),
                    byType.values().stream().mapToInt(Integer::intValue).sum(), byType,
                    linkRow == null ? 0 : (int) linkRow.getLinks(),
                    assessment.getStatus() != AssessmentStatus.PUBLISHED || linkRow == null ? 0 : (int) linkRow.getActiveLinks(),
                    joinedRow == null ? 0 : (int) joinedRow.getJoined(),
                    attemptRow == null ? 0 : (int) attemptRow.getInProgress(),
                    attemptRow == null ? 0 : (int) attemptRow.getSubmitted(),
                    attemptRow == null ? null : attemptRow.getLastActivityAt());
        }).toList();
    }
}
