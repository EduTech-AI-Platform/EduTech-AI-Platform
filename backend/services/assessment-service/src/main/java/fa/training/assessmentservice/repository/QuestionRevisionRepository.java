package fa.training.assessmentservice.repository;
import fa.training.assessmentservice.domain.*;
import org.springframework.data.jpa.repository.*;
import java.util.*;

public interface QuestionRevisionRepository extends JpaRepository<QuestionRevision, UUID> {
    Optional<QuestionRevision> findByQuestionIdAndRevisionNumber(UUID questionId, int revisionNumber);
    List<QuestionRevision> findByQuestionIdOrderByRevisionNumberDesc(UUID questionId);
    void deleteByQuestionId(UUID questionId);
}

