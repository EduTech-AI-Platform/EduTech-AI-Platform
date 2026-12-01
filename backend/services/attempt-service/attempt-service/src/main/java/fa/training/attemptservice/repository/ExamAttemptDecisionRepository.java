package fa.training.attemptservice.repository;

import fa.training.attemptservice.domain.ExamAttemptDecision;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface ExamAttemptDecisionRepository extends JpaRepository<ExamAttemptDecision, UUID> {}
