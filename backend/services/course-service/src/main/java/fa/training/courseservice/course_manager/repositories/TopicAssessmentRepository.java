package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.TopicAssessment;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@Repository
public interface TopicAssessmentRepository extends BaseCrudRepository<TopicAssessment, Long> {

    boolean existsByTopicIdAndAssessmentTypeIdAndIsActiveTrue(Long topicId, Long assessmentTypeId);

    boolean existsByTopicIdAndAssessmentTypeIdAndIdNotAndIsActiveTrue(Long topicId, Long assessmentTypeId, Long id);

    boolean existsByTopicIdAndOrderNoAndIsActiveTrue(Long topicId, Integer orderNo);

    boolean existsByTopicIdAndOrderNoAndIdNotAndIsActiveTrue(Long topicId, Integer orderNo, Long id);

    List<TopicAssessment> findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(Long topicId);

    Optional<TopicAssessment> findByTopicIdAndAssessmentTypeId(Long topicId, Long assessmentTypeId);

    @Query("SELECT COALESCE(SUM(ta.weightPercent), 0) FROM TopicAssessment ta WHERE ta.topic.id = :topicId AND ta.isActive = true")
    BigDecimal sumWeightPercentByTopicId(@Param("topicId") Long topicId);
}
