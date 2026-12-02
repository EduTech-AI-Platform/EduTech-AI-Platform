package fa.training.courseservice.course_manager.repositories;

import java.util.List;
import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.TopicActivity;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface TopicActivityRepository extends BaseCrudRepository<TopicActivity, Long> {

    boolean existsBySessionIdAndOrderNoAndIsActiveTrue(Long sessionId, Integer orderNo);

    boolean existsBySessionIdAndOrderNoAndIdNotAndIsActiveTrue(Long sessionId, Integer orderNo, Long id);

    @Query("select a from TopicActivity a where a.isActive = true and a.session.isActive = true and a.session.chapter.isActive = true and a.session.chapter.topic.isActive = true and a.session.id = ?1 order by a.orderNo asc")
    List<TopicActivity> findBySessionIdOrderByOrderNoAsc(Long sessionId);

    @Query("""
        SELECT a FROM TopicActivity a
        JOIN FETCH a.session s
        JOIN FETCH s.chapter c
        LEFT JOIN FETCH a.deliveryType dt
        LEFT JOIN FETCH a.trainingFormat tf
        WHERE c.topic.id = :topicId AND a.isActive = true AND s.isActive = true AND c.isActive = true
        ORDER BY a.orderNo ASC, a.id ASC
    """)
    List<TopicActivity> findAllByTopicId(@Param("topicId") Long topicId);
}
