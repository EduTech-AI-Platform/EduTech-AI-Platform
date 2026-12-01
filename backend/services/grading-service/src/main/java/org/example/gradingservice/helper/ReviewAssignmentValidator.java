package org.example.gradingservice.helper;

import jakarta.validation.Validator;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.base.crud.validation.ValidationContext;
import org.example.gradingservice.dto.CreateReviewAssignmentRequest;
import org.example.gradingservice.dto.ReviewActor;
import org.example.gradingservice.dto.ReviewAnswerContent;
import org.example.gradingservice.enums.ReviewType;
import org.example.gradingservice.enums.ReviewAnswerType;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.springframework.stereotype.Component;
import java.time.Instant;
import java.util.Objects;

@Component
@RequiredArgsConstructor
public class ReviewAssignmentValidator {
    private final Validator validator;
    public void validateRequest(CreateReviewAssignmentRequest request) {
        ValidationContext errors = new ValidationContext();
        if (request == null) errors.add("request", "Assignment request is required");
        else {
            validator.validate(request).forEach(item -> errors.add(item.getPropertyPath().toString(), item.getMessage()));
            if (request.getDueAt() != null && !request.getDueAt().isAfter(Instant.now())) {
                errors.add("dueAt", "Deadline must be after the assignment time");
            }
        }
        errors.throwIfErrors();
    }
    public void validateAnswer(CreateReviewAssignmentRequest request, ReviewActor actor, ReviewAnswerContent answer) {
        if (answer == null || !Objects.equals(answer.getTenantId(), actor.getTenantId())
                || !Objects.equals(answer.getAnswerId(), request.getAnswerId())
                || answer.getOwnerId() == null || answer.getQuestionContent() == null || answer.getAnswerContent() == null) {
            throw new ReviewIntegrationUnavailableException("Verified answer does not match the assignment request");
        }
        ValidationContext errors = new ValidationContext();
        if (answer.getAnswerType() != ReviewAnswerType.ESSAY && answer.getAnswerType() != ReviewAnswerType.CODING) {
            errors.add("answerId", "Only essay and coding answers support reviews");
        }
        boolean ownAnswer = request.getReviewerId().equals(answer.getOwnerId());
        if (request.getType() == ReviewType.SELF && !ownAnswer) errors.add("reviewerId", "Self-review must be assigned to the answer owner");
        if (request.getType() == ReviewType.PEER && ownAnswer) errors.add("reviewerId", "Peer-review must be assigned to another learner");
        errors.throwIfErrors();
    }
}
