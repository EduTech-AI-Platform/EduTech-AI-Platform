package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.Topic;
import fa.training.courseservice.course_manager.enums.TopicStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TopicRepository extends BaseCrudRepository<Topic, Long> {

    @Override
    @EntityGraph(attributePaths = {"technicalGroup", "sourceTopic"})
    Page<Topic> findAll(@Nullable Specification<Topic> spec, Pageable pageable);

    @Override
    @EntityGraph(attributePaths = {"technicalGroup", "sourceTopic"})
    Optional<Topic> findById(Long id);

    boolean existsByCodeAndVersion(String code, String version);

    boolean existsByCodeAndVersionAndIdNot(String code, String version, Long id);

    Optional<Topic> findByCodeAndVersion(String code, String version);

    List<Topic> findByStatusAndIsActiveTrue(TopicStatus status);

    Page<Topic> findByStatusAndIsActiveTrue(TopicStatus status, Pageable pageable);

    @Modifying
    @Query("UPDATE Topic t SET t.sourceTopic = null WHERE t.sourceTopic.id = :sourceTopicId")
    void nullifySourceTopic(@Param("sourceTopicId") Long sourceTopicId);
}
