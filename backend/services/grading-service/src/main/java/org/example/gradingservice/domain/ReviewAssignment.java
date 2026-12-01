package org.example.gradingservice.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.example.gradingservice.base.crud.domain.BaseEntity;
import org.example.gradingservice.enums.ReviewAnswerType;
import org.example.gradingservice.enums.ReviewType;

import java.time.Instant;
import java.util.UUID;

@Entity
@Getter
@Setter
@NoArgsConstructor
@Table(name = "review_assignments", indexes = {
        @Index(name = "idx_review_assignment_reviewer", columnList = "tenant_id,reviewer_id,is_active"),
        @Index(name = "idx_review_answer_parent", columnList = "submission_assignment_id,tenant_id,reviewer_id")})
public class ReviewAssignment extends BaseEntity {
    // Null cho phân công theo từng Answer cũ; không tự suy luận bài nộp của dữ liệu lịch sử.
    @Column(updatable = false)
    private UUID submissionAssignmentId;
    @Column(nullable = false, updatable = false)
    private Long tenantId;
    @Column(nullable = false, updatable = false)
    private UUID reviewerId;
    @Column(nullable = false, updatable = false)
    private UUID answerId;
    @Column(nullable = false, updatable = false)
    private UUID ownerId;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10, updatable = false)
    private ReviewType type;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10, updatable = false)
    private ReviewAnswerType answerType;
    @Column(nullable = false, length = 255, updatable = false)
    private String questionTitle;
    @Column(nullable = false, updatable = false)
    private Instant assignedAt;
    @Column
    private Instant dueAt;
}
