package org.example.gradingservice.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.example.gradingservice.enums.ReviewType;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class AnswerReviewResponse {

    private UUID id;
    private UUID answerId;
    private ReviewType type;
    private UUID rubricVersionId;
    private UUID rubricSnapshotId;
    private Instant submittedAt;

    // Service chỉ điền khi người xem được phép thấy danh tính.
    @JsonInclude(JsonInclude.Include.NON_NULL)
    private UUID reviewerId;

    private List<CriterionResponse> criteria;
    private BigDecimal totalScore;

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CriterionResponse {
        private UUID criterionId;
        private String name;
        private String description;
        private Integer displayOrder;
        private String comment;
        private BigDecimal maxScore;
        private BigDecimal score;
    }
}