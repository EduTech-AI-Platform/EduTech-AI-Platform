package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.course_manager.entites.ClassTopic;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ClassTopicRepository extends JpaRepository<ClassTopic, Long> {

    List<ClassTopic> findByTrainingClassId(Long trainingClassId);

    List<ClassTopic> findByTrainingClassIdAndIsActiveTrueAndTrainingClassIsActiveTrueOrderBySequenceNoAsc(Long trainingClassId);

    boolean existsByTopicId(Long topicId);

    boolean existsByTrainingClassIdAndTopicId(Long trainingClassId, Long topicId);
    boolean existsByTopicIdAndIsActiveTrueAndTrainingClassIsActiveTrue(Long topicId);
}
