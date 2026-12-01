package org.example.gradingservice.dto;
import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Getter;
@Getter @AllArgsConstructor
public class InstructorReviewResponse {
    private SubmissionReviewFormResponse form;
    private List<AnswerReviewResponse> results;
    private long managementVersion;
    private boolean canApprove;
}
