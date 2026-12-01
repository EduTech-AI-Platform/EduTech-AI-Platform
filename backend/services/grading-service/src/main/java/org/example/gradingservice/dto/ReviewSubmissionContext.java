package org.example.gradingservice.dto;

import org.example.gradingservice.enums.ReviewType;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.example.gradingservice.enums.ReviewAnswerType;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
public class ReviewSubmissionContext {
    private UUID assignmentId;
    private ReviewType assignedType;

    // Lấy từ cơ chế Auth/tenant sau khi tích hợp.
    private Long tenantId;
    private UUID reviewerId;

    // Lấy từ dữ liệu Answer, không lấy chủ sở hữu từ request người dùng.
    private UUID answerId;
    private UUID ownerId;
    private ReviewAnswerType answerType;

    // Kết quả kiểm tra phân công/eligibility và thời gian đánh giá.
    // Mặc định false để không tự cho phép khi thiếu thông tin.
    private boolean eligible;
    private boolean reviewWindowOpen;

    // Snapshot đã được xác định cho đối tượng đánh giá.
    private UUID rubricVersionId;
    private UUID rubricSnapshotId;
    private List<CriterionSnapshot> criteria;

    @Getter
    @Setter
    @NoArgsConstructor
    public static class CriterionSnapshot {
        private UUID criterionId;
        private String name;
        private String description;
        private Integer displayOrder;
        private BigDecimal maxScore;
    }
}