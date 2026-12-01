package org.example.gradingservice.dto;

import java.time.Instant;
import java.util.UUID;
import lombok.Getter;

@Getter
public class ReviewAssignmentManagementResponse {
    public ReviewAssignmentManagementResponse(UUID assignmentId, Instant dueAt, boolean active, long managementVersion, String status, int reviewedAnswers) {
        this.assignmentId = assignmentId;
        this.dueAt = dueAt;
        this.active = active;
        this.managementVersion = managementVersion;
        this.status = status;
        this.reviewedAnswers = reviewedAnswers;
    }
    private UUID assignmentId;
    private Instant dueAt;
    private boolean active;
    private long managementVersion;
    private String status;
    private int reviewedAnswers;
}
