package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.ClassMilestoneTopic;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ClassMilestoneTopicRepository extends BaseCrudRepository<ClassMilestoneTopic, Long> {

    List<ClassMilestoneTopic> findByClassMilestoneIdAndIsActiveTrueAndClassMilestoneIsActiveTrueOrderByStartDateAsc(Long classMilestoneId);

    Optional<ClassMilestoneTopic> findByClassMilestoneIdAndTopicCodeAndTopicVersion(
            Long classMilestoneId, String topicCode, String topicVersion);
}
