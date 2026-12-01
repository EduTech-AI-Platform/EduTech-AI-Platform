package org.example.gradingservice.mapper;

import org.example.gradingservice.domain.AnswerReview;
import org.example.gradingservice.domain.AnswerReviewCriterion;
import org.example.gradingservice.dto.AnswerReviewResponse;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.Comparator;
import java.util.List;

@Component
public class AnswerReviewMapper {
    public AnswerReviewResponse toResponse(AnswerReview review) {
        return toResponse(review, true);
    }

    public AnswerReviewResponse toResponse(AnswerReview review, boolean discloseReviewer) {
        List<AnswerReviewResponse.CriterionResponse> criteria = review.getCriteria().stream().sorted(Comparator.comparing(AnswerReviewCriterion::getDisplayOrder)).map(item -> new AnswerReviewResponse.CriterionResponse(item.getCriterionId(), item.getCriterionName(), item.getCriterionDescription(), item.getDisplayOrder(), item.getComment(), item.getMaxScore(), item.getScore())).toList();

        // Đây là response gửi lại cho chính người vừa submit.
        // API xem Review của người khác cần mapping theo quyền riêng.
        // Không biến dữ liệu lịch sử chưa có điểm thành 0 điểm.
        boolean scored = !criteria.isEmpty() && criteria.stream()
                .allMatch(item -> item.getScore() != null && item.getMaxScore() != null);
        BigDecimal totalScore = scored ? criteria.stream()
                .map(AnswerReviewResponse.CriterionResponse::getScore)
                .reduce(BigDecimal.ZERO, BigDecimal::add) : null;
        return new AnswerReviewResponse(review.getId(), review.getAnswerId(), review.getType(), review.getRubricVersionId(), review.getRubricSnapshotId(), review.getSubmittedAt(), discloseReviewer ? review.getReviewerId() : null, criteria, totalScore);
    }
}
