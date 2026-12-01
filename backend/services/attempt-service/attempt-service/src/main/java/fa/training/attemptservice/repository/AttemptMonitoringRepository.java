package fa.training.attemptservice.repository;

import fa.training.attemptservice.domain.AttemptMonitoring;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;

public interface AttemptMonitoringRepository extends JpaRepository<AttemptMonitoring, UUID> {
    Optional<AttemptMonitoring> findByAttemptId(Long attemptId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select m from AttemptMonitoring m where m.id = :id")
    Optional<AttemptMonitoring> findByIdForUpdate(@Param("id") UUID id);
}
