package org.example.gradingservice.repository;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.example.gradingservice.domain.ReviewRound;
import org.example.gradingservice.enums.ReviewType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReviewRoundRepository extends JpaRepository<ReviewRound, UUID> {
    Optional<ReviewRound> findFirstByTenantIdAndAssessmentIdAndTypeOrderByRoundNumberDesc(Long tenantId, UUID assessmentId, ReviewType type);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from ReviewRound r where r.tenantId = :tenant and r.assessmentId = :assessment and r.type = :type and r.roundNumber = (select max(latest.roundNumber) from ReviewRound latest where latest.tenantId = :tenant and latest.assessmentId = :assessment and latest.type = :type)")
    Optional<ReviewRound> lockConfiguration(@Param("tenant") Long tenant, @Param("assessment") UUID assessment, @Param("type") ReviewType type);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from ReviewRound r where r.id = :id and r.tenantId = :tenant")
    Optional<ReviewRound> lockRound(@Param("id") UUID id, @Param("tenant") Long tenant);
}
