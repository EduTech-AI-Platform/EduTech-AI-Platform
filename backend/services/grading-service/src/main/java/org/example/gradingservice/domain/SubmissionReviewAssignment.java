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
@Table(name = "submission_review_assignments", uniqueConstraints = @UniqueConstraint(
        name = "uk_submission_round_assignment", columnNames = {"tenant_id", "round_id", "submission_id"}),
        indexes = @Index(name = "idx_submission_reviewer", columnList = "tenant_id,reviewer_id,is_active"))
public class SubmissionReviewAssignment extends BaseEntity {
    @Column(updatable = false) private UUID roundId; // null only for unmapped historical allocations
    @Column(nullable = false, updatable = false) private Long tenantId;
    @Column(nullable = false, updatable = false) private UUID assessmentId;
    @Column(nullable = false, updatable = false, length = 255) private String assessmentTitle;
    @Column(nullable = false, updatable = false) private UUID submissionId;
    @Column(nullable = false, updatable = false) private UUID ownerId;
    @Column(nullable = false, updatable = false) private UUID reviewerId;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false, length = 10) private ReviewType type;
    // Chính sách đã chốt lúc phân công; không thay đổi lịch sử sau khi chấm.
    @Column(nullable = false, updatable = false, columnDefinition = "boolean default false") private boolean anonymous;
    @Column(nullable = false, updatable = false) private UUID rubricId;
    @Column(nullable = false, updatable = false) private Integer versionNumber;
    @Column(nullable = false, updatable = false) private Instant assignedAt;
    @Column private Instant dueAt;
    @Column private UUID aiDraftId;
    @Column(nullable = false, columnDefinition = "bigint default 0") private long managementVersion;
    @ElementCollection
    @CollectionTable(name = "submission_review_answers", joinColumns = @JoinColumn(name = "assignment_id"), uniqueConstraints = {
            @UniqueConstraint(name = "uk_submission_answer", columnNames = {"assignment_id", "answer_id"}),
            @UniqueConstraint(name = "uk_submission_question_order", columnNames = {"assignment_id", "question_order"}),
            @UniqueConstraint(name = "uk_submission_public_answer", columnNames = {"assignment_id", "public_answer_id"})})
    @OrderBy("questionOrder ASC")
    private List<SubmissionReviewAnswer> answers = new ArrayList<>();
}
