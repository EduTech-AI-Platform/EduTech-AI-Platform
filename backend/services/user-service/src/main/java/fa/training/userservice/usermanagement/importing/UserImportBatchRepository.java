package fa.training.userservice.usermanagement.importing;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.time.LocalDateTime;

@Repository
public interface UserImportBatchRepository extends BaseCrudRepository<UserImportBatch, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<UserImportBatch> findByStatusOrderByCreatedAtAsc(
            UserImportBatchStatus status,
            Pageable pageable);

    List<UserImportBatch> findTop50ByOrderByCreatedAtDesc();
    List<UserImportBatch> findByStatusAndStartedAtBefore(UserImportBatchStatus status, LocalDateTime before);
}
