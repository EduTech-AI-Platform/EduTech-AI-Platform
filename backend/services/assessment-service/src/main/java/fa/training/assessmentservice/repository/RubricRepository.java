package fa.training.assessmentservice.repository;

import fa.training.assessmentservice.base.crud.domain.BaseCrudRepository;
import fa.training.assessmentservice.domain.Rubric;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface RubricRepository extends BaseCrudRepository<Rubric, UUID> {

    // Khóa bản ghi cho đến khi transaction kết thúc.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Rubric r where r.id = :id")
    Optional<Rubric> findForUpdate(@Param("id") UUID id);
}
