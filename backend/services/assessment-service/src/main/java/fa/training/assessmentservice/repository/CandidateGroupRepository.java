package fa.training.assessmentservice.repository;

import fa.training.assessmentservice.domain.CandidateGroup;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface CandidateGroupRepository extends JpaRepository<CandidateGroup, UUID> {

    boolean existsByAssessment_IdAndNormalizedName(UUID assessmentId, String normalizedName);

    @Query("select g from CandidateGroup g where g.startsAt is not null and g.endsAt is not null "
            + "order by g.startsAt desc")
    List<CandidateGroup> findFixedWindowGroups();

    @Query("select g from CandidateGroup g where g.startsAt is not null and g.endsAt is not null "
            + "and g.createdBy = :createdBy order by g.startsAt desc")
    List<CandidateGroup> findFixedWindowGroupsByCreator(@Param("createdBy") Long createdBy);

    List<CandidateGroup> findByAssessment_IdOrderByCreatedAtDesc(UUID assessmentId);

    List<CandidateGroup> findByAssessment_IdAndCreatedByOrderByCreatedAtDesc(UUID assessmentId, Long createdBy);

    @Query("select g from CandidateGroup g join fetch g.assessment where g.accessToken = :token")
    Optional<CandidateGroup> findWithAssessmentByAccessToken(@Param("token") String token);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select g from CandidateGroup g where g.accessToken = :token")
    Optional<CandidateGroup> findLockedByAccessToken(@Param("token") String token);
}
