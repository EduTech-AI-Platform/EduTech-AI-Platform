package org.example.gradingservice.repository;

import org.example.gradingservice.domain.AttemptGrade;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AttemptGradeRepository extends JpaRepository<AttemptGrade, UUID> {

    @EntityGraph(attributePaths = "items")
    Optional<AttemptGrade> findWithItemsByAttemptId(UUID attemptId);

    List<AttemptGrade> findByAssessmentIdOrderBySubmittedAtAscIdAsc(UUID assessmentId);

    List<AttemptGrade> findByAssessmentIdAndAttemptIdInOrderBySubmittedAtAscIdAsc(UUID assessmentId,
                                                                                  Collection<UUID> attemptIds);
}
