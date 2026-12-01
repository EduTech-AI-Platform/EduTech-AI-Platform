package org.example.gradingservice.dto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;
@Getter @Setter
public class ApproveReviewRequest {
    @NotNull @Min(0) private Long expectedVersion;
    @NotBlank @Size(max=2000) private String reason;
    @NotNull @Valid private SubmitSubmissionReviewRequest review;
    private UUID aiDraftId;
}
