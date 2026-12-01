package fa.training.assessmentservice.repository;

import fa.training.assessmentservice.base.crud.domain.BaseCrudRepository;
import fa.training.assessmentservice.domain.ExamPolicyVersion;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;
import java.util.List;
import fa.training.assessmentservice.enums.PolicyOwnerScope;
import org.springframework.data.jpa.repository.EntityGraph;

@Repository
public interface ExamPolicyVersionRepository
        extends BaseCrudRepository<ExamPolicyVersion, UUID> {

    @EntityGraph(attributePaths = {"policy", "rules"})
    @Query("""
        SELECT v FROM ExamPolicyVersion v JOIN v.policy p
        WHERE p.tenantId = :tenantId AND p.ownerScope = :scope
          AND p.status = fa.training.assessmentservice.enums.PolicyStatus.ACTIVE
          AND p.isActive = true AND v.isActive = true
          AND v.revisionNumber = (SELECT MAX(latest.revisionNumber)
                                  FROM ExamPolicyVersion latest WHERE latest.policy.id = p.id)
        ORDER BY p.id
        """)
    List<ExamPolicyVersion> findMatchingCandidates(@Param("tenantId") Long tenantId,
                                                  @Param("scope") PolicyOwnerScope scope);

    Optional<ExamPolicyVersion> findFirstByPolicy_IdOrderByRevisionNumberDesc(UUID policyId);

    boolean existsByPolicy_Id(UUID policyId);

    @Query("""
        SELECT version.policy.id
        FROM ExamPolicyVersion version
        WHERE version.id = :id
        """)
    Optional<UUID> findPolicyIdByVersionId(@Param("id") UUID id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<ExamPolicyVersion> findVersionById(UUID id);
}
