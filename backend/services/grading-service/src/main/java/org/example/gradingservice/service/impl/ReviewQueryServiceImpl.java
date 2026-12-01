package org.example.gradingservice.service.impl;

import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.domain.ReviewAssignment;
import org.example.gradingservice.dto.*;
import org.example.gradingservice.exception.ResourceNotFoundException;
import org.example.gradingservice.helper.ReviewEligibilityGuard;
import org.example.gradingservice.helper.ReviewQueryValidator;
import org.example.gradingservice.mapper.ReviewQueryMapper;
import org.example.gradingservice.repository.ReviewAssignmentRepository;
import org.example.gradingservice.service.ReviewActorProvider;
import org.example.gradingservice.service.ReviewAnswerProvider;
import org.example.gradingservice.service.ReviewQueryService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ReviewQueryServiceImpl implements ReviewQueryService {
    private final ReviewEligibilityGuard eligibility;
    private final ReviewAssignmentRepository repository;
    private final ReviewActorProvider actorProvider;
    private final ReviewAnswerProvider answerProvider;
    private final ReviewQueryValidator validator;
    private final ReviewQueryMapper mapper;

    @Override
    public ReviewSubmissionResponse getSubmission(UUID assignmentId) {
        ReviewActor actor = actorProvider.currentReviewer();
        validator.validateActor(actor);
        // Kiểm tra scope trước khi gọi nguồn nội dung Answer.
        // Ngoài scope và không tồn tại đều trả 404, tránh lộ phân công của người khác.
        ReviewAssignment assignment = repository.findByIdAndTenantIdAndReviewerIdAndIsActiveTrue(
                assignmentId, actor.getTenantId(), actor.getReviewerId())
                .orElseThrow(() -> new ResourceNotFoundException("Assigned review not found"));
        eligibility.requireEligible(assignment);
        ReviewAnswerContent content = answerProvider.load(actor.getTenantId(), assignment.getAnswerId());
        validator.validateContent(assignment, content);
        return mapper.toSubmission(assignment, content);
    }
}
