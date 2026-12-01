package org.example.gradingservice.helper;

import org.example.gradingservice.base.crud.validation.ValidationContext;
import org.example.gradingservice.domain.ReviewAssignment;
import org.example.gradingservice.dto.ReviewActor;
import org.example.gradingservice.dto.ReviewAnswerContent;
import org.example.gradingservice.enums.ReviewAnswerType;
import org.example.gradingservice.enums.ReviewType;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.springframework.stereotype.Component;
import java.util.Objects;

@Component
public class ReviewQueryValidator {
    public void validatePage(int page, int size) {
        ValidationContext errors = new ValidationContext();
        if (page < 0) errors.add("page", "Page must not be negative");
        if (size < 1 || size > 100) errors.add("size", "Page size must be between 1 and 100");
        errors.throwIfErrors();
    }

    public void validateActor(ReviewActor actor) {
        if (actor == null || actor.getTenantId() == null || actor.getReviewerId() == null) {
            throw new ReviewIntegrationUnavailableException("Verified reviewer context is not available");
        }
    }

    public void validateContent(ReviewAssignment assignment, ReviewAnswerContent content) {
        if (content == null || !Objects.equals(content.getTenantId(), assignment.getTenantId())
                || !Objects.equals(content.getAnswerId(), assignment.getAnswerId())
                || !Objects.equals(content.getOwnerId(), assignment.getOwnerId())
                || content.getAnswerType() != assignment.getAnswerType()
                || content.getQuestionContent() == null || content.getAnswerContent() == null) {
            throw new ReviewIntegrationUnavailableException("Answer content does not match the assigned submission");
        }
        boolean ownAnswer = Objects.equals(assignment.getReviewerId(), assignment.getOwnerId());
        if ((assignment.getType() == ReviewType.SELF && !ownAnswer)
                || (assignment.getType() == ReviewType.PEER && ownAnswer)
                || (content.getAnswerType() != ReviewAnswerType.ESSAY
                    && content.getAnswerType() != ReviewAnswerType.CODING)) {
            throw new ReviewIntegrationUnavailableException("Review assignment contains invalid review data");
        }
    }
}
