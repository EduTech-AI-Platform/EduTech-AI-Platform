package fa.training.assessmentservice.repository;

import fa.training.assessmentservice.domain.AssessmentQuestion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

public interface AssessmentQuestionRepository extends JpaRepository<AssessmentQuestion, UUID> {
    boolean existsByQuestion_Id(UUID questionId);

    @Query("""
            select aq from AssessmentQuestion aq
            join fetch aq.revision r
            left join fetch r.options
            where aq.assessment.id = :assessmentId
            order by aq.orderIndex
            """)
    List<AssessmentQuestion> findWithRevisionByAssessmentId(@Param("assessmentId") UUID assessmentId);
}
