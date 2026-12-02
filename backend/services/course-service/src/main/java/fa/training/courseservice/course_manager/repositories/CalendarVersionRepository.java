package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.CalendarVersion;
import fa.training.courseservice.course_manager.enums.CalendarStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface CalendarVersionRepository extends BaseCrudRepository<CalendarVersion, Long> {

    @Override
    @EntityGraph(attributePaths = {"trainingClass"})
    Page<CalendarVersion> findAll(@Nullable Specification<CalendarVersion> spec, Pageable pageable);

    @Override
    @EntityGraph(attributePaths = {"trainingClass"})
    Optional<CalendarVersion> findById(Long id);

    List<CalendarVersion> findByTrainingClassIdAndIsActiveTrueAndTrainingClassIsActiveTrueOrderByCreatedAtDesc(Long trainingClassId);

    List<CalendarVersion> findByTrainingClassIdAndStatusAndIsActiveTrueAndTrainingClassIsActiveTrue(Long trainingClassId, CalendarStatus status);

    Optional<CalendarVersion> findFirstByTrainingClassIdAndStatus(Long trainingClassId, CalendarStatus status);

    Optional<CalendarVersion> findByTrainingClassIdAndVersionAndIsActiveTrueAndTrainingClassIsActiveTrue(Long trainingClassId, String version);

    boolean existsByTrainingClassIdAndVersion(Long trainingClassId, String version);

    long countByTrainingClassId(Long trainingClassId);

    @Query(value = "SELECT * FROM calendar_versions WHERE training_class_id = :trainingClassId AND is_active = true " +
            "ORDER BY COALESCE(major_version, 1) DESC, COALESCE(minor_version, 0) DESC, id DESC LIMIT 1",
            nativeQuery = true)
    Optional<CalendarVersion> findFirstByTrainingClassIdOrderByMajorVersionDescMinorVersionDesc(@Param("trainingClassId") Long trainingClassId);

    @EntityGraph(attributePaths = "trainingClass")
    List<CalendarVersion> findByTrainingClassIdInAndStatusAndIsActiveTrue(
            Collection<Long> classIds, CalendarStatus status);
}
