package fa.training.courseservice.course_manager.repositories;

import org.springframework.data.jpa.repository.Query;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.TopicSession;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TopicSessionRepository extends BaseCrudRepository<TopicSession, Long> {
    boolean existsByChapterIdAndSessionNoAndIsActiveTrue(Long chapterId, Integer sessionNo);
    boolean existsByChapter_Topic_IdAndSessionNoAndIsActiveTrue(Long topicId, Integer sessionNo);
    boolean existsByChapter_Topic_IdAndSessionNoAndIdNotAndIsActiveTrue(Long topicId, Integer sessionNo, Long id);
    @Query("select s from TopicSession s where s.isActive = true and s.chapter.isActive = true and s.chapter.topic.isActive = true and s.chapter.id = ?1 order by s.sessionNo asc")
    List<TopicSession> findByChapterIdOrderBySessionNoAsc(Long chapterId);
    @Query("select s from TopicSession s where s.isActive = true and s.chapter.isActive = true and s.chapter.topic.isActive = true and s.chapter.topic.id = ?1 order by s.sessionNo asc")
    List<TopicSession> findByChapter_Topic_IdOrderBySessionNoAsc(Long topicId);
    Optional<TopicSession> findByChapter_Topic_IdAndSessionNo(Long topicId, Integer sessionNo);
}
