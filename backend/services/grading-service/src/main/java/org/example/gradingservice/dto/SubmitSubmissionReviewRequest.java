package org.example.gradingservice.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;
import java.util.List;

@Getter
@Setter
public class SubmitSubmissionReviewRequest {
    private java.util.UUID aiDraftId;
    @Valid
    @NotEmpty
    private List<@NotNull SubmitAnswerReviewRequest> answers;
}
