package fa.training.assessmentservice.repository;

import fa.training.assessmentservice.base.crud.domain.BaseCrudRepository;
import fa.training.assessmentservice.domain.Assessment;
import org.springframework.stereotype.Repository;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AssessmentRepository extends BaseCrudRepository<Assessment, UUID> {
    Optional<Assessment> findFirstByTitleAndCategory_IdAndVersionNumber(
            String title, UUID categoryId, Integer versionNumber);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Assessment a where a.id = :id")
    Optional<Assessment> findByIdForVersioning(@Param("id") UUID id);

    Optional<Assessment> findFirstBySeriesIdOrderByVersionNumberDesc(UUID seriesId);

    List<Assessment> findBySeriesIdOrderByVersionNumberAsc(UUID seriesId);
//    boolean existsByCodeIgnoreCase(String code);
}
