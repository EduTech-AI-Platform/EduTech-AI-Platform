package fa.training.assessmentservice.repository;

import fa.training.assessmentservice.base.crud.domain.BaseCrudRepository;
import fa.training.assessmentservice.domain.ExamPolicy;
import org.springframework.stereotype.Repository;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;

import java.util.Optional;

import java.util.UUID;

@Repository
public interface ExamPolicyRepository
        extends BaseCrudRepository<ExamPolicy, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<ExamPolicy> findPolicyById(UUID id);
}
