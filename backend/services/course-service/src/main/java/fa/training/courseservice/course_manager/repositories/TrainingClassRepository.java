package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.TrainingClass;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface TrainingClassRepository extends BaseCrudRepository<TrainingClass, Long> {

    @Override
    @EntityGraph(attributePaths = {
            "program",
            "academyBrand",
            "traineeType",
            "trainingFormat",
            "deliveryType",
            "skill"
    })
    Page<TrainingClass> findAll(@Nullable Specification<TrainingClass> spec, Pageable pageable);

    @Override
    @EntityGraph(attributePaths = {
            "program",
            "academyBrand",
            "traineeType",
            "trainingFormat",
            "deliveryType",
            "skill"
    })
    Optional<TrainingClass> findById(Long id);

    Optional<TrainingClass> findByCode(String code);

    boolean existsByCode(String code);

    boolean existsByCodeAndIdNot(String code, Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT c FROM TrainingClass c WHERE c.id = :id")
    Optional<TrainingClass> findByIdForUpdate(@Param("id") Long id);

    Long countByDepartmentId(Long departmentId);
}
