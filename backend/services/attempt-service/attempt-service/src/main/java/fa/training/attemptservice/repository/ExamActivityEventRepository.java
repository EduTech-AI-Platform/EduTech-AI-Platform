package fa.training.attemptservice.repository;

import fa.training.attemptservice.domain.ExamActivityEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ExamActivityEventRepository extends JpaRepository<ExamActivityEvent, UUID> {
    Optional<ExamActivityEvent> findByMonitoring_IdAndEventKey(UUID monitoringId, String eventKey);

    List<ExamActivityEvent> findAllByMonitoring_IdOrderByOccurredAtAscReceivedAtAsc(UUID monitoringId);
}
