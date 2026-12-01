package org.example.gradingservice.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.example.gradingservice.base.crud.domain.BaseEntity;
import org.example.gradingservice.enums.ReviewType;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Getter
@Setter
@NoArgsConstructor
@Table(name = "answer_reviews", uniqueConstraints = {
        @UniqueConstraint(name = "uk_answer_review_request", columnNames = {"tenant_id", "reviewer_id", "request_id"}),
        @UniqueConstraint(name = "uk_answer_review_assignment", columnNames = {"tenant_id", "assignment_id"})})
public class AnswerReview extends BaseEntity {
    // Nullable để giữ các review lịch sử chưa liên kết phân công.
    @Column(updatable = false)
    private UUID assignmentId;

    // Để sẵn dữ liệu tenant; chưa triển khai cách lấy tenant.
    @Column(name = "tenant_id", nullable = false, updatable = false)
    private Long tenantId;

    // Một câu trả lời cụ thể trong một lần làm bài.
    // Không dùng questionId thay cho answerId.
    @Column(name = "answer_id", nullable = false, updatable = false)
    private UUID answerId;

    // Người thực hiện đánh giá; service xác định sau khi tích hợp Auth.
    @Column(name = "reviewer_id", nullable = false, updatable = false)
    private UUID reviewerId;

    // Chủ sở hữu câu trả lời; lấy từ phần quản lý Answer.
    @Column(name = "reviewee_id", nullable = false, updatable = false)
    private UUID revieweeId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10, updatable = false)
    private ReviewType type;

    // ID do client tạo cho một thao tác gửi.
    // Retry cùng thao tác phải sử dụng lại ID này.
    @Column(name = "request_id", nullable = false, updatable = false)
    private UUID requestId;

    // Các tham chiếu do service xác định từ dữ liệu đánh giá được giao.
    // Không tạo quan hệ JPA tới entity của service khác.
    @Column(nullable = false, updatable = false)
    private UUID rubricVersionId;

    @Column(nullable = false, updatable = false)
    private UUID rubricSnapshotId;

    @Column(nullable = false, updatable = false)
    private Instant submittedAt;

    // Chỉ cascade tạo mới, chưa cung cấp thao tác xóa lịch sử.
    @OneToMany(mappedBy = "review", cascade = CascadeType.PERSIST)
    @OrderBy("displayOrder ASC")
    private List<AnswerReviewCriterion> criteria = new ArrayList<>();

    // Đồng bộ hai phía quan hệ trước khi lưu.
    public void addCriterion(AnswerReviewCriterion criterion) {
        criterion.setReview(this);
        criteria.add(criterion);
    }
}
