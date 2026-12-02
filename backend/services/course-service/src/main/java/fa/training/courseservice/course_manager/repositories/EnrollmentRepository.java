package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.Enrollment;
import fa.training.courseservice.course_manager.enums.EnrollmentStatus;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface EnrollmentRepository extends BaseCrudRepository<Enrollment, Long> {
    interface ClassTraineeCount {
        Long getClassId();

        long getTraineeCount();
    }

    @Query("select e.trainingClass.id as classId, count(e.id) as traineeCount from Enrollment e "
            + "where e.trainingClass.id in :classIds and e.isActive = true "
            + "group by e.trainingClass.id")
    List<ClassTraineeCount> countTraineesByClassIds(@Param("classIds") Collection<Long> classIds);

    boolean existsByTrainingClassIdAndTraineeIdAndIsActiveTrue(Long trainingClassId, Long traineeId);

    boolean existsByTrainingClassIdAndTraineeIdAndIdNotAndIsActiveTrue(Long trainingClassId, Long traineeId, Long id);

    Optional<Enrollment> findByTrainingClassIdAndTraineeId(Long trainingClassId, Long traineeId);

    long countByTrainingClassIdAndStatus(Long trainingClassId, EnrollmentStatus status);

    boolean existsByTraineeIdAndStatusAndIsActiveTrue(Long traineeId, EnrollmentStatus status);

    boolean existsByTraineeIdAndStatusAndIdNotAndIsActiveTrue(Long traineeId, EnrollmentStatus status, Long id);

    List<Enrollment> findByTraineeIdAndIsActiveTrueAndTrainingClassIsActiveTrueOrderByEnrolledDateDesc(Long traineeId);
    List<Enrollment> findByTrainingClassId(Long trainingClassId);

    @EntityGraph(attributePaths = "trainingClass")
    List<Enrollment> findByTraineeIdAndStatusAndIsActiveTrue(Long traineeId, EnrollmentStatus status);

    @Query("SELECT e FROM Enrollment e WHERE e.trainingClass.id = :classId AND e.isActive = true")
    List<Enrollment> findWithTraineeByClassId(@Param("classId") Long classId);
}
