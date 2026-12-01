package fa.training.assessmentservice.repository;

import fa.training.assessmentservice.base.crud.domain.BaseCrudRepository;
import fa.training.assessmentservice.domain.AssessmentCategory;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface AssessmentCategoryRepository extends BaseCrudRepository<AssessmentCategory, UUID> {
    boolean existsByCodeIgnoreCase(String code);
    java.util.Optional<AssessmentCategory> findByCodeIgnoreCase(String code);
}
