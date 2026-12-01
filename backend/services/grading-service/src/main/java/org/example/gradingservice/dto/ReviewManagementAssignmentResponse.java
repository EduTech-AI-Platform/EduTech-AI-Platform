package org.example.gradingservice.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import org.example.gradingservice.enums.ReviewType;

/** Manager-only view; never returned by the learner list. */
@Getter
@AllArgsConstructor
public class ReviewManagementAssignmentResponse {
    private UUID assignmentId;
    private UUID assessmentId;
    private String assessmentTitle;
    private UUID reviewerId;
    private UUID ownerId;
    private ReviewType type;
    private boolean anonymous;
    private UUID rubricId;
    private Integer versionNumber;
    private Instant dueAt;
    private long managementVersion;
    private long configurationVersion;
    private int roundNumber;
    private ReviewProgress progress;
    private List<ReviewSubmissionContext.CriterionSnapshot> criteria;
}
