package org.example.gradingservice.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.Setter;
import org.example.gradingservice.enums.ReviewAnswerType;
import org.example.gradingservice.enums.ReviewType;
import java.util.List;
import java.util.UUID;

@Getter
@AllArgsConstructor
public class SubmissionReviewFormResponse {
    @Setter private ReviewProgress progress;
    @Setter private ReviewApprovalResponse approval;
    @Setter private java.time.Instant dueAt;
    @Setter private Integer versionNumber;
    // Reviewer-only request IDs allow safe retries of already scored answers in a batch.
    @Setter private java.util.Map<UUID, UUID> reviewRequestIds = java.util.Map.of();

    public SubmissionReviewFormResponse(UUID assignmentId, boolean anonymous, UUID assessmentId, String assessmentTitle,
            UUID submissionId, ReviewType type, List<Answer> answers) {
        this.assignmentId = assignmentId;
        this.anonymous = anonymous;
        this.assessmentId = assessmentId;
        this.assessmentTitle = assessmentTitle;
        this.submissionId = submissionId;
        this.type = type;
        this.answers = answers;
    }

    private UUID assignmentId;
    private boolean anonymous;
    private UUID assessmentId;
    private String assessmentTitle;
    private UUID submissionId;
    private ReviewType type;
    private List<Answer> answers;

    @Getter
    @AllArgsConstructor
    public static class Answer {
        private UUID answerId;
        private Integer questionOrder;
        private ReviewAnswerType answerType;
        private String questionContent;
        private String answerContent;
        private String language;
        private boolean reviewable;
        private ReviewRubricResponse rubric;
    }
}
