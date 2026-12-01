package org.example.gradingservice.repository;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Set;
import java.util.Optional;
import java.util.UUID;
import org.example.gradingservice.domain.SubmissionReviewAssignment;
import org.example.gradingservice.enums.ReviewType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SubmissionReviewAssignmentRepository extends JpaRepository<SubmissionReviewAssignment, UUID> {
    Page<SubmissionReviewAssignment> findByTenantIdAndAssessmentIdIn(Long tenantId, Set<UUID> assessmentIds, Pageable pageable);
    Page<SubmissionReviewAssignment> findByTenantIdAndAssessmentIdInAndRoundIdIsNotNull(Long tenantId, Set<UUID> assessmentIds, Pageable pageable);
    boolean existsByTenantIdAndAssessmentIdAndTypeAndRoundIdIsNull(Long tenantId, UUID assessmentId, ReviewType type);
    List<SubmissionReviewAssignment> findByRoundIdAndTenantIdOrderByIdAsc(UUID roundId, Long tenantId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from SubmissionReviewAssignment a where a.roundId = :round and a.tenantId = :tenant order by a.id")
    List<SubmissionReviewAssignment> lockRoundMembers(@Param("round") UUID roundId, @Param("tenant") Long tenantId);
    Optional<SubmissionReviewAssignment> findByRoundIdAndTenantIdAndSubmissionId(UUID roundId, Long tenantId, UUID submissionId);
    Optional<SubmissionReviewAssignment> findByIdAndTenantIdAndReviewerId(UUID id, Long tenantId, UUID reviewerId);
    @Query("select a.roundId from SubmissionReviewAssignment a where a.id = :id and a.tenantId = :tenant and a.reviewerId = :reviewer")
    Optional<UUID> findAssignedRoundId(@Param("id") UUID id, @Param("tenant") Long tenant, @Param("reviewer") UUID reviewer);
    Page<SubmissionReviewAssignment> findByTenantIdAndReviewerId(Long tenantId, UUID reviewerId, Pageable pageable);
    Page<SubmissionReviewAssignment> findByTenantIdAndReviewerIdAndType(Long tenantId, UUID reviewerId, ReviewType type, Pageable pageable);
    Optional<SubmissionReviewAssignment> findByIdAndTenantIdAndIsActiveTrue(UUID id, Long tenantId);
    List<SubmissionReviewAssignment> findByTenantIdAndOwnerIdAndSubmissionIdAndIsActiveTrueOrderByAssignedAtAscIdAsc(Long tenantId, UUID ownerId, UUID submissionId);
    Optional<SubmissionReviewAssignment> findByIdAndTenantIdAndReviewerIdAndIsActiveTrue(UUID id, Long tenantId, UUID reviewerId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from SubmissionReviewAssignment a where a.id = :id and a.tenantId = :tenant and a.reviewerId = :reviewer and a.isActive = true")
    Optional<SubmissionReviewAssignment> lockAssigned(@Param("id") UUID id, @Param("tenant") Long tenant, @Param("reviewer") UUID reviewer);
    @Query("select a.roundId from SubmissionReviewAssignment a where a.id = :id and a.tenantId = :tenant")
    Optional<UUID> findRoundForManagement(@Param("id") UUID id,@Param("tenant") Long tenant);
    Optional<SubmissionReviewAssignment> findByIdAndTenantId(UUID id, Long tenantId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from SubmissionReviewAssignment a where a.id = :id and a.tenantId = :tenant")
    Optional<SubmissionReviewAssignment> lockForManagement(@Param("id") UUID id, @Param("tenant") Long tenant);
}
