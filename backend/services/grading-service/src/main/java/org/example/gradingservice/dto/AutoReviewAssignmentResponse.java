package org.example.gradingservice.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import java.util.List;

@Getter
@AllArgsConstructor
public class AutoReviewAssignmentResponse {
    private int createdCount;
    private int reusedCount;
    private List<SubmissionAssignmentResponse> assignments;
}
