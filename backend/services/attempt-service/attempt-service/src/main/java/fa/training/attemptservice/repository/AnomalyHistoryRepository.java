package fa.training.attemptservice.repository;

import fa.training.attemptservice.domain.AnomalyHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AnomalyHistoryRepository extends JpaRepository<AnomalyHistory, UUID> {
    List<AnomalyHistory> findAllBySignal_IdOrderByCreatedAtAsc(UUID signalId);
}
