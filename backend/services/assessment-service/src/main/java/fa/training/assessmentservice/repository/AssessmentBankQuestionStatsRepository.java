package fa.training.assessmentservice.repository;

import fa.training.assessmentservice.domain.Question;
import fa.training.assessmentservice.enums.QuestionEnums.Difficulty;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionStatus;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface AssessmentBankQuestionStatsRepository extends Repository<Question, UUID> {
    interface BankDifficultyCount {
        UUID getBankId();
        Difficulty getDifficulty();
        Long getQuestionCount();
    }

    @Query("select q.bank.id as bankId, q.difficulty as difficulty, count(q.id) as questionCount " +
            "from Question q where q.bank.id in :bankIds and q.status = :status " +
            "group by q.bank.id, q.difficulty")
    List<BankDifficultyCount> countActiveQuestionsByBankAndDifficulty(
            @Param("bankIds") Collection<UUID> bankIds,
            @Param("status") QuestionStatus status);
}
