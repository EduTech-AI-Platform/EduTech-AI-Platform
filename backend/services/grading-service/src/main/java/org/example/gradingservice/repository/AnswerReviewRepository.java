package org.example.gradingservice.repository;

import org.example.gradingservice.domain.AnswerReview;
import org.springframework.data.repository.Repository;

import java.util.Optional;
import java.util.UUID;

public interface AnswerReviewRepository extends Repository<AnswerReview, UUID> {

    Optional<AnswerReview> findFirstByTenantIdAndAssignmentId(Long tenantId, UUID assignmentId);

    // Lưu Review mới và các tiêu chí qua cascade PERSIST.
    AnswerReview save(AnswerReview review);

    Optional<AnswerReview> findByIdAndTenantId(UUID id, Long tenantId);

    // Dùng kiểm tra request gửi lặp ở bước service.
    Optional<AnswerReview> findByTenantIdAndReviewerIdAndRequestId(Long tenantId, UUID reviewerId, UUID requestId);
}