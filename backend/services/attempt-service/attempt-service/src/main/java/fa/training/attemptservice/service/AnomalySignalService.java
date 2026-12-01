package fa.training.attemptservice.service;

import fa.training.attemptservice.dto.response.AnomalySignalResponse;
import fa.training.attemptservice.enums.AnomalyReviewResult;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

public interface AnomalySignalService {
    Page<AnomalySignalResponse> getAllVisible(UUID userId, Pageable pageable);
    AnomalySignalResponse.Detail getVisibleById(UUID id, UUID userId);
    AnomalySignalResponse.Detail startReview(UUID id, UUID userId);
    AnomalySignalResponse.Detail addNote(UUID id, String note, UUID userId);
    AnomalySignalResponse.Detail completeReview(UUID id, AnomalyReviewResult result, String reason, UUID userId);
    AnomalySignalResponse.Detail reopen(UUID id, String reason, UUID userId);
}
