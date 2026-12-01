package org.example.gradingservice.dto;

import java.time.Instant;
import lombok.AllArgsConstructor;
import lombok.Getter;

/** Derived from saved reviews; no duplicated status column. */
@Getter
@AllArgsConstructor
public class ReviewProgress {
    private String status;
    private int totalAnswers;
    private int reviewedAnswers;
    private int remainingAnswers;
    private Instant submittedAt;
}
