package fa.training.userservice.usermanagement.importing;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface UserImportRowRepository extends BaseCrudRepository<UserImportRow, Long> {
    List<UserImportRow> findByBatchIdOrderByRowNumberAsc(Long batchId);
    List<UserImportRow> findByBatchIdAndStatusOrderByRowNumberAsc(Long batchId, UserImportRowStatus status);
    long countByBatchIdAndStatus(Long batchId, UserImportRowStatus status);
}
