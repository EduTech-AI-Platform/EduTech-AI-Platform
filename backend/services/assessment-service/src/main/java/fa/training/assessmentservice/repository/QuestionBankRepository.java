package fa.training.assessmentservice.repository;
import fa.training.assessmentservice.domain.*;
import fa.training.assessmentservice.base.crud.domain.BaseCrudRepository;
import fa.training.assessmentservice.enums.QuestionBankStatus;
import java.util.*;

public interface QuestionBankRepository extends BaseCrudRepository<QuestionBank, UUID> {
    Optional<QuestionBank> findFirstByName(String name);
    Optional<QuestionBank> findFirstByNormalizedName(String normalizedName);
    boolean existsByNormalizedNameAndStatusNot(String normalizedName, QuestionBankStatus status);
    boolean existsByNormalizedNameAndIdNotAndStatusNot(String normalizedName, UUID id, QuestionBankStatus status);
}

