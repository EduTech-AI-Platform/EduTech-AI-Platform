package org.example.gradingservice.dto;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
@Getter @AllArgsConstructor
public class ReviewApprovalResponse {
    private String status;
    private Instant approvedAt;
    private String reason;
    private List<AnswerReviewResponse> effectiveResults;
}
