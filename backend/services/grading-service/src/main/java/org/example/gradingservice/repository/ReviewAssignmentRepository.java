package org.example.gradingservice.repository;

import org.example.gradingservice.domain.ReviewAssignment;
import org.example.gradingservice.enums.ReviewType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.repository.Repository;
import java.util.Optional;
import java.util.List;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.UUID;

public interface ReviewAssignmentRepository extends Repository<ReviewAssignment, UUID> {
    List<ReviewAssignment> findBySubmissionAssignmentIdAndTenantIdAndReviewerId(UUID parent, Long tenant, UUID reviewer);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from ReviewAssignment a where a.id = :id and a.tenantId = :tenant and a.reviewerId = :reviewer and a.isActive = true")
    Optional<ReviewAssignment> findForReview(@Param("id") UUID id, @Param("tenant") Long tenant, @Param("reviewer") UUID reviewer);
    List<ReviewAssignment> findByTenantIdAndReviewerIdAndAnswerIdAndTypeAndIsActiveTrue(Long tenant, UUID reviewer, UUID answer, ReviewType type);
    List<ReviewAssignment> findByTenantIdAndAnswerIdAndTypeAndIsActiveTrue(Long tenantId, UUID answerId, ReviewType type);
    List<ReviewAssignment> findBySubmissionAssignmentIdAndTenantIdAndReviewerIdAndIsActiveTrue(UUID parent, Long tenant, UUID reviewer);
    Optional<ReviewAssignment> findBySubmissionAssignmentIdAndAnswerIdAndTenantIdAndReviewerIdAndIsActiveTrue(UUID parent, UUID answer, Long tenant, UUID reviewer);
    @Query("select a from ReviewAssignment a where a.tenantId = :tenant and a.reviewerId = :reviewer and a.isActive = true and a.submissionAssignmentId is null and (:type is null or a.type = :type)")
    Page<ReviewAssignment> findLegacyAssigned(@Param("tenant") Long tenant, @Param("reviewer") UUID reviewer, @Param("type") ReviewType type, Pageable pageable);
    ReviewAssignment save(ReviewAssignment assignment);
    // Chỉ dùng để seed không tạo trùng; không áp đặt số lần phân công nghiệp vụ.
    boolean existsByTenantIdAndReviewerIdAndAnswerIdAndType(Long tenantId, UUID reviewerId, UUID answerId, ReviewType type);
    Page<ReviewAssignment> findByTenantIdAndReviewerIdAndIsActiveTrue(Long tenantId, UUID reviewerId, Pageable pageable);
    Page<ReviewAssignment> findByTenantIdAndReviewerIdAndIsActiveTrueAndType(Long tenantId, UUID reviewerId, ReviewType type, Pageable pageable);
    Optional<ReviewAssignment> findByIdAndTenantIdAndReviewerIdAndIsActiveTrue(UUID id, Long tenantId, UUID reviewerId);
}
