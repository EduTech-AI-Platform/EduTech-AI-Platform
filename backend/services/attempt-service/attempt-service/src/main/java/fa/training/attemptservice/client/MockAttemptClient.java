package fa.training.attemptservice.client;

import fa.training.attemptservice.exception.ResourceNotFoundException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
@ConditionalOnProperty(name = "app.attempt-service.mode", havingValue = "mock")
public class MockAttemptClient implements AttemptClient {

    private final UUID assessmentId;

    public MockAttemptClient(
            @Value("${app.attempt-service.mock-assessment-id:11111111-1111-1111-1111-111111111111}")
            UUID assessmentId
    ) {
        this.assessmentId = assessmentId;
    }

    @Override
    public AttemptInfo getAttempt(Long attemptId) {
        if (attemptId == null) {
            throw new ResourceNotFoundException("Attempt", "id", null);
        }
        return new AttemptInfo(attemptId, assessmentId, "IN_PROGRESS");
    }
}
