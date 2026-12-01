package fa.training.assessmentservice.repository;

import fa.training.assessmentservice.base.crud.domain.BaseCrudRepository;
import fa.training.assessmentservice.domain.RubricCriterion;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RubricCriterionRepository extends Repository<RubricCriterion, UUID> {

    RubricCriterion save(RubricCriterion criterion);

    // Đọc tiêu chí của một version theo đúng thứ tự.
    List<RubricCriterion>
    findByRubricVersion_IdAndTenantIdOrderByDisplayOrderAsc(
            UUID rubricVersionId,
            Long tenantId
    );
}
