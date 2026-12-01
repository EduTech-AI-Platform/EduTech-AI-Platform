package fa.training.attemptservice.repository;

import fa.training.attemptservice.domain.AnomalyEvidence;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AnomalyEvidenceRepository extends JpaRepository<AnomalyEvidence, UUID> {
    List<AnomalyEvidence> findAllBySignal_IdOrderByRecordedAtAsc(UUID signalId);
}
