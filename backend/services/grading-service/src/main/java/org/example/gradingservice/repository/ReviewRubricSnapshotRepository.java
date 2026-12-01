package org.example.gradingservice.repository;

import org.example.gradingservice.domain.ReviewRubricSnapshot;
import org.springframework.data.repository.Repository;
import java.util.Optional;
import java.util.UUID;

public interface ReviewRubricSnapshotRepository extends Repository<ReviewRubricSnapshot, UUID> {
    ReviewRubricSnapshot save(ReviewRubricSnapshot snapshot);
    Optional<ReviewRubricSnapshot> findByAssignment_IdAndTenantId(UUID assignmentId, Long tenantId);
}
