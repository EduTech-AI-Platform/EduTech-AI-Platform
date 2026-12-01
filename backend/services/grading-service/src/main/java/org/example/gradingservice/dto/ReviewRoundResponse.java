package org.example.gradingservice.dto;

import java.time.Instant;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import org.example.gradingservice.enums.ReviewType;

@Getter
@AllArgsConstructor
public class ReviewRoundResponse {
    private UUID assessmentId;
    private ReviewType type;
    private boolean active;
    private long managementVersion;
    private Instant cancelledAt;
    private int assignmentCount;
    private int reviewedAnswers;
}
