package org.example.gradingservice.helper;

import jakarta.validation.Validator;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.base.crud.validation.ValidationContext;
import org.example.gradingservice.domain.AnswerReview;
import org.example.gradingservice.domain.AnswerReviewCriterion;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import java.math.BigDecimal;
import org.example.gradingservice.dto.ReviewCriterionRequest;
import org.example.gradingservice.dto.ReviewSubmissionContext;
import org.example.gradingservice.dto.SubmitAnswerReviewRequest;
import org.example.gradingservice.enums.ReviewAnswerType;
import org.example.gradingservice.enums.ReviewType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class AnswerReviewValidator {

    private final Validator validator;

    public void validateRequest(SubmitAnswerReviewRequest request) {
        ValidationContext errors = new ValidationContext();

        if (request == null) {
            errors.add("request", "Review request is required");
            errors.throwIfErrors();
            return;
        }

        // Kiểm tra cả khi service được gọi trực tiếp, không đi qua controller.
        validator.validate(request).forEach(violation -> errors.add(violation.getPropertyPath().toString(), violation.getMessage()));

        errors.throwIfErrors();
    }

    public void validateContext(SubmitAnswerReviewRequest request, ReviewSubmissionContext context) {
        validateContext(request, context, true);
    }

    public void validateContext(SubmitAnswerReviewRequest request, ReviewSubmissionContext context, boolean checkWindow) {

        if (context == null || context.getTenantId() == null || context.getReviewerId() == null || context.getAnswerId() == null || context.getOwnerId() == null || context.getAnswerType() == null) {

            throw new ReviewIntegrationUnavailableException("Verified review context is not available");
        }

        if (!Objects.equals(request.getAnswerId(), context.getAnswerId())) {
            throw new AccessDeniedException("Review context does not match the requested answer");
        }

        if (context.getAssignedType() != null && request.getType() != context.getAssignedType()) {
            throw new AccessDeniedException("Review type does not match the assigned review");
        }

        if (!context.isEligible()) {
            throw new AccessDeniedException("Reviewer is not eligible to review this answer");
        }

        ValidationContext errors = new ValidationContext();

        if (checkWindow && !context.isReviewWindowOpen()) {
            errors.add("answerId", "Review is outside the permitted time window");
        }

        if (context.getAnswerType() != ReviewAnswerType.ESSAY && context.getAnswerType() != ReviewAnswerType.CODING) {

            errors.add("answerId", "Only essay and coding answers support this review flow");
        }

        errors.throwIfErrors();

        boolean ownAnswer = context.getReviewerId().equals(context.getOwnerId());

        if (request.getType() == ReviewType.SELF && !ownAnswer) {
            throw new AccessDeniedException("Self-review must target your own answer");
        }

        if (request.getType() == ReviewType.PEER && ownAnswer) {
            throw new AccessDeniedException("Peer-review must target another learner's answer");
        }
    }

    public void validateDuplicateCriteria(SubmitAnswerReviewRequest request) {

        Set<UUID> selected = new HashSet<>();
        ValidationContext errors = new ValidationContext();

        for (int index = 0; index < request.getCriteria().size(); index++) {
            UUID id = request.getCriteria().get(index).getCriterionId();

            if (!selected.add(id)) {
                errors.add("criteria[" + index + "].criterionId", "Criterion must not appear more than once");
            }
        }

        errors.throwIfErrors();
    }

    public void validateSelectedCriteria(
            SubmitAnswerReviewRequest request,
            Map<UUID, ReviewSubmissionContext.CriterionSnapshot> snapshot) {

        ValidationContext errors = new ValidationContext();

        for (int index = 0; index < request.getCriteria().size(); index++) {
            ReviewCriterionRequest item = request.getCriteria().get(index);

            // Chỉ chấp nhận tiêu chí thuộc snapshot được giao.
            if (!snapshot.containsKey(item.getCriterionId())) {
                errors.add(
                        "criteria[" + index + "].criterionId",
                        "Criterion does not belong to the assigned rubric snapshot"
                );
            }
        }

        if (request.getCriteria().size() != snapshot.size()) {
            errors.add("criteria", "Every assigned criterion must be scored");
        }
        for (int index = 0; index < request.getCriteria().size(); index++) {
            ReviewCriterionRequest item = request.getCriteria().get(index);
            ReviewSubmissionContext.CriterionSnapshot criterion = snapshot.get(item.getCriterionId());
            if (criterion != null && item.getScore().compareTo(criterion.getMaxScore()) > 0) {
                errors.add("criteria[" + index + "].score", "Score must not exceed the criterion maximum");
            }
        }
        errors.throwIfErrors();
    }

    public Map<UUID, ReviewSubmissionContext.CriterionSnapshot> validateSnapshot(ReviewSubmissionContext context) {

        if (context.getRubricVersionId() == null || context.getRubricSnapshotId() == null || context.getCriteria() == null) {

            throw new ReviewIntegrationUnavailableException("Assigned rubric snapshot is not available");
        }

        Set<UUID> ids = new HashSet<>();
        BigDecimal maximumTotal = BigDecimal.ZERO;

        for (ReviewSubmissionContext.CriterionSnapshot criterion : context.getCriteria()) {
            if (criterion == null || criterion.getMaxScore() == null
                    || criterion.getMaxScore().signum() <= 0
                    || criterion.getMaxScore().compareTo(BigDecimal.TEN) > 0
                    || criterion.getMaxScore().scale() > 2 || criterion.getCriterionId() == null || criterion.getName() == null || criterion.getName().isBlank() || criterion.getName().length() > 255 || criterion.getDisplayOrder() == null || criterion.getDisplayOrder() < 1 || !ids.add(criterion.getCriterionId())) {

                throw new ReviewIntegrationUnavailableException("Assigned rubric snapshot contains invalid criteria");
            }
            maximumTotal = maximumTotal.add(criterion.getMaxScore());
        }
        if (maximumTotal.compareTo(BigDecimal.TEN) != 0) {
            throw new ReviewIntegrationUnavailableException("Assigned rubric maximum scores must sum to 10");
        }

        return context.getCriteria().stream().collect(Collectors.toMap(ReviewSubmissionContext.CriterionSnapshot::getCriterionId, Function.identity()));
    }

    public boolean sameRequest(AnswerReview existing, SubmitAnswerReviewRequest request) {

        if (!existing.getAnswerId().equals(request.getAnswerId()) || existing.getType() != request.getType()) {
            return false;
        }

        // So sánh theo criterionId, không phụ thuộc thứ tự phần tử JSON.
        // Dữ liệu lịch sử có thể có comment null; lượt gửi mới yêu cầu nhận xét.
        Map<UUID, String> oldComments = new HashMap<>();
        existing.getCriteria().forEach(item -> oldComments.put(item.getCriterionId(), item.getComment()));

        Map<UUID, String> newComments = new HashMap<>();
        request.getCriteria().forEach(item -> newComments.put(item.getCriterionId(), item.getComment()));

        if (!oldComments.equals(newComments)) {
            return false;
        }
        Map<UUID, BigDecimal> oldScores = new HashMap<>();
        existing.getCriteria().forEach(item -> oldScores.put(item.getCriterionId(),
                item.getScore() == null ? null : item.getScore().stripTrailingZeros()));
        Map<UUID, BigDecimal> newScores = new HashMap<>();
        request.getCriteria().forEach(item -> newScores.put(item.getCriterionId(), item.getScore().stripTrailingZeros()));
        return oldScores.equals(newScores);
    }

}