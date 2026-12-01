package org.example.gradingservice.repository;
import java.util.Optional;
import java.util.UUID;
import org.example.gradingservice.domain.ReviewApproval;
import org.springframework.data.jpa.repository.JpaRepository;
public interface ReviewApprovalRepository extends JpaRepository<ReviewApproval,UUID> {
    Optional<ReviewApproval> findByTenantIdAndAssignmentId(Long tenantId, UUID assignmentId);
}
