package org.example.gradingservice.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import org.example.gradingservice.enums.ReviewAnswerType;
import org.example.gradingservice.enums.ReviewType;
import java.util.UUID;

@Getter
@AllArgsConstructor
public class ReviewSubmissionResponse {
    private UUID assignmentId;
    private UUID answerId;
    private ReviewType type;
    private ReviewAnswerType answerType;
    private String questionContent;
    private String answerContent;
    private String language;
}
