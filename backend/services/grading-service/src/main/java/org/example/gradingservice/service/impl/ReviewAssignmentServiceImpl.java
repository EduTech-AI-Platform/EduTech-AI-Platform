package org.example.gradingservice.service.impl;

import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.domain.ReviewAssignment;
import org.example.gradingservice.domain.ReviewRubricSnapshot;
import org.example.gradingservice.dto.*;
import org.example.gradingservice.helper.ReviewAssignmentValidator;
import org.example.gradingservice.helper.ReviewEligibilityGuard;
import org.example.gradingservice.helper.ReviewQueryValidator;
import org.example.gradingservice.mapper.ReviewAssignmentMapper;
import org.example.gradingservice.repository.ReviewAssignmentRepository;
import org.example.gradingservice.service.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ReviewAssignmentServiceImpl implements ReviewAssignmentService {
    private final ReviewEligibilityGuard eligibility;
    private final ReviewAssignmentAccessProvider access;
    private final ReviewAnswerProvider answers;
    private final ReviewAssignmentRepository assignments;
    private final ReviewSnapshotImportService snapshots;
    private final ReviewAssignmentValidator validator;
    private final ReviewQueryValidator actorValidator;
    private final ReviewAssignmentMapper mapper;

    @Override
    @Transactional
    public CreateReviewAssignmentResponse create(CreateReviewAssignmentRequest request) {
        validator.validateRequest(request);
        ReviewActor actor = access.requireAssigner(request.getAnswerId(), request.getReviewerId());
        actorValidator.validateActor(actor);
        ReviewAnswerContent answer = answers.load(actor.getTenantId(), request.getAnswerId());
        validator.validateAnswer(request, actor, answer);
        ReviewAssignment assignment = new ReviewAssignment();
        assignment.setSubmissionAssignmentId(request.getSubmissionAssignmentId());
        assignment.setTenantId(actor.getTenantId());
        assignment.setReviewerId(request.getReviewerId());
        assignment.setAnswerId(answer.getAnswerId());
        assignment.setOwnerId(answer.getOwnerId());
        assignment.setType(request.getType());
        assignment.setAnswerType(answer.getAnswerType());
        String title = answer.getQuestionContent();
        assignment.setQuestionTitle(title.substring(0, Math.min(255, title.length())));
        assignment.setAssignedAt(Instant.now());
        assignment.setDueAt(request.getDueAt());
        // Ghi người thực hiện phân công, không nhầm với người được giao đánh giá.
        assignment.setCreatedBy(actor.getReviewerId());
        assignment.setUpdatedBy(actor.getReviewerId());
        eligibility.requireEligible(assignment);
        ReviewAssignment saved = assignments.save(assignment);
        ReviewRubricSnapshot snapshot = snapshots.capture(saved, request.getRubricId(), request.getVersionNumber());
        return mapper.toResponse(saved, snapshot);
    }
}
