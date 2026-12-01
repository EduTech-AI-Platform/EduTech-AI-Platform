package org.example.gradingservice.service;

import org.example.gradingservice.dto.AssignedReviewPageResponse;
import org.example.gradingservice.dto.ReviewSubmissionResponse;
import java.util.UUID;

public interface ReviewQueryService {
    ReviewSubmissionResponse getSubmission(UUID assignmentId);
}
