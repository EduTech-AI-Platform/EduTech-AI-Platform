package fa.training.attemptservice.repository;

import fa.training.attemptservice.base.crud.domain.BaseCrudRepository;
import fa.training.attemptservice.domain.MonitoringConfig;

import java.util.UUID;
import java.util.Optional;

public interface MonitoringConfigRepository
        extends BaseCrudRepository<MonitoringConfig, UUID> {

    boolean existsByAssessmentId(UUID assessmentId);

    Optional<MonitoringConfig> findByAssessmentId(UUID assessmentId);

    boolean existsByAssessmentIdAndIdNot(UUID assessmentId, UUID id);

}
