package org.example.gradingservice.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Getter;
import org.example.gradingservice.enums.ReviewType;
import java.util.List;
import java.util.UUID;

/** Dành cho chủ bài sau release; không trả assignment của người chấm hoặc dữ liệu tài khoản. */
@Getter
@AllArgsConstructor
public class ReceivedSubmissionReviewResponse {
    private ReviewType type;
    private boolean anonymous;
    @JsonInclude(JsonInclude.Include.NON_NULL)
    private UUID reviewerId;
    private List<AnswerReviewResponse> answers;
}
