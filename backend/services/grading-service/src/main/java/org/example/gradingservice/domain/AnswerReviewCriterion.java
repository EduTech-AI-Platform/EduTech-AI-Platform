package org.example.gradingservice.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.example.gradingservice.base.crud.domain.BaseEntity;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Getter
@Setter
@NoArgsConstructor
@Table(name = "answer_review_criteria", uniqueConstraints = {@UniqueConstraint(name = "uk_review_criterion", columnNames = {"review_id", "criterion_id"})})
public class AnswerReviewCriterion extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "review_id", nullable = false, updatable = false)
    private AnswerReview review;

    @Column(nullable = false, updatable = false)
    private Long tenantId;

    // Tiêu chí thuộc đúng rubric snapshot của Review.
    @Column(name = "criterion_id", nullable = false, updatable = false)
    private UUID criterionId;

    // Sao chép từ snapshot đáng tin cậy, không lấy tên từ request.
    @Column(nullable = false, length = 255, updatable = false)
    private String criterionName;

    @Column(columnDefinition = "text", updatable = false)
    private String criterionDescription;

    @Column(nullable = false, updatable = false)
    private Integer displayOrder;

    // Lưu cả điểm tối đa để kết quả không phụ thuộc rubric hiện tại.
    // Nullable chỉ để tương thích các review cũ chưa có điểm.
    @Column(name = "max_score", precision = 4, scale = 2, updatable = false)
    private BigDecimal maxScore;

    @Column(precision = 4, scale = 2, updatable = false)
    private BigDecimal score;

    // Lượt gửi mới bắt buộc nhận xét; giữ dữ liệu lịch sử có thể null.
    @Column(columnDefinition = "text", updatable = false)
    private String comment;
}