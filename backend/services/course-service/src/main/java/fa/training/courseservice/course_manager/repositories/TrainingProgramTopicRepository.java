package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.course_manager.entites.TrainingProgramTopic;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TrainingProgramTopicRepository extends JpaRepository<TrainingProgramTopic, Long> {
    List<TrainingProgramTopic> findByTrainingProgramId(Long trainingProgramId);
    List<TrainingProgramTopic> findByTrainingProgramIdAndIsActiveTrueOrderByDisplayOrderAsc(Long trainingProgramId);
    boolean existsByTopicIdAndIsActiveTrueAndTrainingProgramIsActiveTrue(Long topicId);
}
