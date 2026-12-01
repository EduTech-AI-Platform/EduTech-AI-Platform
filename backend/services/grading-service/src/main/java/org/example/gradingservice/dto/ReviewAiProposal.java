package org.example.gradingservice.dto;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
@Getter @AllArgsConstructor
public class ReviewAiProposal {
    private UUID draftId;
    private SubmitSubmissionReviewRequest review;
}
