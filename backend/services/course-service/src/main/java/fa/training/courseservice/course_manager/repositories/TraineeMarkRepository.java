package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.TraineeMark;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TraineeMarkRepository extends BaseCrudRepository<TraineeMark, Long> {

    @Query("""
        SELECT tm FROM TraineeMark tm
        JOIN FETCH tm.enrollment e
        JOIN FETCH tm.topicAssessment ta
        JOIN FETCH ta.assessmentType at
        WHERE e.trainingClass.id = :classId
          AND ta.topic.id = :topicId
    """)
    List<TraineeMark> findByClassIdAndTopicId(@Param("classId") Long classId, @Param("topicId") Long topicId);
}

