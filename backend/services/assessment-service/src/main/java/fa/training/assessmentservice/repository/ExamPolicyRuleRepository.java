package fa.training.assessmentservice.repository;

import fa.training.assessmentservice.base.crud.domain.BaseCrudRepository;
import fa.training.assessmentservice.domain.ExamPolicyRule;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface ExamPolicyRuleRepository
        extends BaseCrudRepository<ExamPolicyRule, UUID> {
}