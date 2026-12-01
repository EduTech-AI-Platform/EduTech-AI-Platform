package org.example.gradingservice.repository;

import java.util.UUID;
import org.example.gradingservice.domain.ReviewAuditEntry;
import org.springframework.data.repository.Repository;

public interface ReviewAuditRepository extends Repository<ReviewAuditEntry, UUID> {
    ReviewAuditEntry save(ReviewAuditEntry entry);
}
