package org.example.gradingservice.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import org.example.gradingservice.enums.ReviewType;
import java.util.UUID;

/** Metadata nội bộ đã xác minh; không nhận eligibility hoặc tenant từ client. */
@Getter
@AllArgsConstructor
public class ReviewEligibilityContext {
    private final Long tenantId;
    private final UUID assessmentId;
    private final UUID submissionId;
    private final UUID answerId;
    private final UUID reviewerId;
    private final UUID ownerId;
    private final ReviewType type;
}
