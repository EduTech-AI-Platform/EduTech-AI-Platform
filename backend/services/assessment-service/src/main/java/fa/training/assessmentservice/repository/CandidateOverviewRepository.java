package fa.training.assessmentservice.repository;

import fa.training.assessmentservice.domain.Assessment;
import fa.training.assessmentservice.domain.CandidateGroup;
import fa.training.assessmentservice.enums.AssessmentStatus;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface CandidateOverviewRepository extends Repository<CandidateGroup, UUID> {

    interface LinkTotals {
        UUID getAssessmentId();

        long getLinks();

        long getActiveLinks();
    }

    interface JoinedTotals {
        UUID getAssessmentId();

        long getJoined();
    }

    interface AttemptTotals {
        UUID getAssessmentId();

        long getSubmitted();

        long getInProgress();

        Instant getLastActivityAt();
    }

    interface QuestionTotals {
        UUID getAssessmentId();

        fa.training.assessmentservice.enums.QuestionEnums.QuestionType getType();

        long getTotal();
    }

    @Query("select a from Assessment a where a.status in :statuses order by a.createdAt desc")
    List<Assessment> findAssessments(@Param("statuses") Collection<AssessmentStatus> statuses, Pageable page);

    @Query("""
            select g.assessment.id as assessmentId, count(g) as links,
                   sum(case when g.status = fa.training.assessmentservice.enums.InviteLinkStatus.ACTIVE
                             and (g.endsAt is null or g.endsAt > :now) then 1 else 0 end) as activeLinks
            from CandidateGroup g
            where :seeAll = true or g.createdBy = :userId
            group by g.assessment.id
            """)
    List<LinkTotals> linkTotals(@Param("seeAll") boolean seeAll, @Param("userId") Long userId,
                                @Param("now") Instant now);

    @Query("""
            select g.assessment.id as assessmentId, count(m) as joined
            from CandidateGroupMember m join m.group g
            where :seeAll = true or g.createdBy = :userId
            group by g.assessment.id
            """)
    List<JoinedTotals> joinedTotals(@Param("seeAll") boolean seeAll, @Param("userId") Long userId);

    @Query("""
            select g.assessment.id as assessmentId,
                   count(distinct case when a.status = fa.training.assessmentservice.enums.AttemptStatus.SUBMITTED
                                       then m.id end) as submitted,
                   count(distinct case when a.status = fa.training.assessmentservice.enums.AttemptStatus.IN_PROGRESS
                                       then m.id end) as inProgress,
                   max(coalesce(a.submittedAt, a.startedAt)) as lastActivityAt
            from AssessmentAttempt a
            join CandidateGroupMember m on m.id = a.participantId
            join m.group g
            where :seeAll = true or g.createdBy = :userId
            group by g.assessment.id
            """)
    List<AttemptTotals> attemptTotals(@Param("seeAll") boolean seeAll, @Param("userId") Long userId);

    @Query("""
            select aq.assessment.id as assessmentId, aq.revision.type as type, count(aq) as total
            from AssessmentQuestion aq
            where aq.assessment.id in :assessmentIds
            group by aq.assessment.id, aq.revision.type
            """)
    List<QuestionTotals> questionTotals(@Param("assessmentIds") Collection<UUID> assessmentIds);
}
