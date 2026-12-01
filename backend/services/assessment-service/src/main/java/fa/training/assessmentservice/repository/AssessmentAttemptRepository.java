package fa.training.assessmentservice.repository;

import fa.training.assessmentservice.domain.AssessmentAttempt;
import fa.training.assessmentservice.enums.AttemptStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AssessmentAttemptRepository extends JpaRepository<AssessmentAttempt, UUID> {

    Optional<AssessmentAttempt> findFirstByAssessment_IdAndOwnerKeyAndStatus(
            UUID assessmentId, String ownerKey, AttemptStatus status);

    int countByAssessment_IdAndOwnerKey(UUID assessmentId, String ownerKey);

    List<AssessmentAttempt> findByAssessment_IdAndOwnerKeyOrderByAttemptNumberAsc(UUID assessmentId, String ownerKey);

    @Query("""
            select a.id as id, a.participantId as participantId, a.attemptNumber as attemptNumber, a.status as status,
                   a.submitReason as submitReason, a.submittedAt as submittedAt
            from AssessmentAttempt a
            where a.assessment.id = :assessmentId and a.participantId in :participantIds
            """)
    List<ParticipantAttemptRow> findRowsByAssessmentAndParticipants(@Param("assessmentId") UUID assessmentId,
                                                                    @Param("participantIds") Collection<UUID> participantIds);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from AssessmentAttempt a where a.id = :id")
    Optional<AssessmentAttempt> findByIdForUpdate(@Param("id") UUID id);

    @Query("select a.id from AssessmentAttempt a where a.status = :status and a.deadlineAt <= :cutoff")
    List<UUID> findIdsByStatusAndDeadlineAtBefore(@Param("status") AttemptStatus status, @Param("cutoff") Instant cutoff);
}
