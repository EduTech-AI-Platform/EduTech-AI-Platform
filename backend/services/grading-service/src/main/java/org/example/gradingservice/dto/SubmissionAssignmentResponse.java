package org.example.gradingservice.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import org.example.gradingservice.enums.ReviewType;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Getter
public class SubmissionAssignmentResponse {
    public SubmissionAssignmentResponse(UUID assignmentId, boolean anonymous, UUID assessmentId, String assessmentTitle, UUID submissionId, UUID reviewerId, ReviewType type, UUID rubricId, Integer versionNumber, Instant dueAt, List<AnswerReference> answers) {
        this.assignmentId = assignmentId;
        this.anonymous = anonymous;
        this.assessmentId = assessmentId;
        this.assessmentTitle = assessmentTitle;
        this.submissionId = submissionId;
        this.reviewerId = reviewerId;
        this.type = type;
        this.rubricId = rubricId;
        this.versionNumber = versionNumber;
        this.dueAt = dueAt;
        this.answers = answers;
    }
    private UUID assignmentId;
    private boolean anonymous;
    private UUID assessmentId;
    private String assessmentTitle;
    private UUID submissionId;
    private UUID reviewerId;
    private ReviewType type;
    private UUID rubricId;
    private Integer versionNumber;
    private Instant dueAt;
    private List<AnswerReference> answers;

    @Getter
    @AllArgsConstructor
    public static class AnswerReference {
        private UUID answerId;
        private UUID rubricVersionId;
        private UUID rubricSnapshotId;
    }
}
