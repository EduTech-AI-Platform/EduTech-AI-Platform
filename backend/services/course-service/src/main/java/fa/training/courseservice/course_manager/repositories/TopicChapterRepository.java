package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.TopicChapter;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TopicChapterRepository extends BaseCrudRepository<TopicChapter, Long> {
    boolean existsByTopicIdAndOrderNoAndIsActiveTrue(Long topicId, Integer orderNo);
    boolean existsByTopicIdAndOrderNoAndIdNotAndIsActiveTrue(Long topicId, Integer orderNo, Long id);
    boolean existsByTopicIdAndNameAndIsActiveTrue(Long topicId, String name);
    boolean existsByTopicIdAndNameAndIdNotAndIsActiveTrue(Long topicId, String name, Long id);
    List<TopicChapter> findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(Long topicId);
    Optional<TopicChapter> findByTopicIdAndOrderNo(Long topicId, Integer orderNo);
}
