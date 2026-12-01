package fa.training.assessmentservice.repository;
import fa.training.assessmentservice.domain.*;
import fa.training.assessmentservice.base.crud.domain.BaseCrudRepository;
import fa.training.assessmentservice.enums.QuestionEnums.Difficulty;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionStatus;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.*;

public interface QuestionRepository extends BaseCrudRepository<Question, UUID> {
    interface BankQuestionCountProjection {
        UUID getBankId();
        Long getQuestionCount();
    }

    @Query("select q.bank.id as bankId, count(q.id) as questionCount " +
            "from Question q where q.bank.id in :bankIds and q.status = :status group by q.bank.id")
    List<BankQuestionCountProjection> countQuestionsByBankIds(
            @Param("bankIds") Collection<UUID> bankIds,
            @Param("status") QuestionStatus status);

    Optional<Question> findFirstByBank_IdAndRevisions_Content(UUID bankId, String content);
    Optional<Question> findFirstByRevisions_Content(String content);

    @Query("select distinct revision.content from QuestionRevision revision where revision.content in :contents")
    List<String> findExistingQuestionContents(@Param("contents") Collection<String> contents);

    long countByBank_IdAndTypeAndDifficultyAndStatus(UUID bankId, QuestionType type,
                                                    Difficulty difficulty, QuestionStatus status);

    List<Question> findByBank_IdAndTypeAndDifficultyAndStatusOrderByIdAsc(
            UUID bankId, QuestionType type, Difficulty difficulty,
            QuestionStatus status, Pageable pageable);

    long countByBank_Id(UUID bankId);
    long countByBank_IdAndStatus(UUID bankId, QuestionStatus status);
}

