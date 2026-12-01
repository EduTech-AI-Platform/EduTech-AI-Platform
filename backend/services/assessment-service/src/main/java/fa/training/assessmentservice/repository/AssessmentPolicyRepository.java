package fa.training.assessmentservice.repository;

import fa.training.assessmentservice.base.crud.domain.BaseCrudRepository;
import fa.training.assessmentservice.domain.AssessmentPolicy;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface AssessmentPolicyRepository
        extends BaseCrudRepository<AssessmentPolicy, UUID> {

    Optional<AssessmentPolicy> findByAssessment_Id(UUID assessmentId);
}