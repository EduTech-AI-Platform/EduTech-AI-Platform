package fa.training.attemptservice.service;

import fa.training.attemptservice.dto.request.ExamAttemptDecisionRequest;
import fa.training.attemptservice.dto.response.ExamAttemptDecisionResponse;

import java.util.UUID;

public interface ExamAttemptDecisionService {
    ExamAttemptDecisionResponse create(Long attemptId, ExamAttemptDecisionRequest request, UUID userId);
}
