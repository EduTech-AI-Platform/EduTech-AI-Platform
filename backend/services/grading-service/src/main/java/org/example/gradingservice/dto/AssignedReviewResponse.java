package org.example.gradingservice.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.Setter;
import org.example.gradingservice.enums.ReviewAnswerType;
import org.example.gradingservice.enums.ReviewType;

@JsonInclude(JsonInclude.Include.NON_NULL)
@Getter
@Setter
@AllArgsConstructor
public class AssignedReviewResponse {
    private ReviewProgress progress;
    private UUID assessmentId;
    private UUID submissionId;
    private String assessmentTitle;
    private Integer answerCount;
    private Boolean anonymous;

    // Constructor cũ phục vụ dữ liệu Answer chưa có liên kết bài nộp.
    public AssignedReviewResponse(UUID assignmentId, UUID answerId, ReviewType type, ReviewAnswerType answerType,
            String questionTitle, Instant assignedAt, Instant dueAt) {
        this.assignmentId = assignmentId;
        this.answerId = answerId;
        this.type = type;
        this.answerType = answerType;
        this.questionTitle = questionTitle;
        this.assignedAt = assignedAt;
        this.dueAt = dueAt;
    }

    private UUID assignmentId;
    private UUID answerId;
    private ReviewType type;
    private ReviewAnswerType answerType;
    private String questionTitle;
    private Instant assignedAt;
    private Instant dueAt;
}
