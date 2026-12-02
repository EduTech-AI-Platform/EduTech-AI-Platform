package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.ClassMilestone;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ClassMilestoneRepository extends BaseCrudRepository<ClassMilestone, Long> {

    List<ClassMilestone> findByTrainingClassIdAndIsActiveTrueAndTrainingClassIsActiveTrueOrderByStartDateAsc(Long trainingClassId);

    Optional<ClassMilestone> findByTrainingClassIdAndMilestoneKey(Long trainingClassId, String milestoneKey);
}
