package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.EnrollmentMilestone;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface EnrollmentMilestoneRepository extends BaseCrudRepository<EnrollmentMilestone, Long> {

    List<EnrollmentMilestone> findByEnrollmentIdAndIsActiveTrue(Long enrollmentId);

    List<EnrollmentMilestone> findByClassMilestoneIdAndIsActiveTrue(Long classMilestoneId);

    Optional<EnrollmentMilestone> findByEnrollmentIdAndClassMilestoneId(Long enrollmentId, Long classMilestoneId);
}
