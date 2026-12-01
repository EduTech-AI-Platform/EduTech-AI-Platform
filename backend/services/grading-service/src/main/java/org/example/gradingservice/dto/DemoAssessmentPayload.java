package org.example.gradingservice.dto;

import lombok.Getter;
import lombok.Setter;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@com.fasterxml.jackson.annotation.JsonIgnoreProperties(ignoreUnknown=true)
@Getter @Setter
public class DemoAssessmentPayload {
    private List<Work> submissions;
    private List<Criterion> criteria;
    @com.fasterxml.jackson.annotation.JsonIgnoreProperties(ignoreUnknown=true)
@Getter @Setter
    public static class Work {
        private UUID attemptId;
        private UUID assessmentId;
        private UUID participantId;
        private String assessmentTitle;
        private String status;
        private Instant submittedAt;
        private List<Answer> answers;
    }
    @com.fasterxml.jackson.annotation.JsonIgnoreProperties(ignoreUnknown=true)
@Getter @Setter
    public static class Answer {
        private UUID answerId;
        private int questionOrder;
        private String questionContent;
        private String answerContent;
    }
    @com.fasterxml.jackson.annotation.JsonIgnoreProperties(ignoreUnknown=true)
@Getter @Setter
    public static class Criterion {
        private UUID criterionId;
        private String name;
        private String description;
        private BigDecimal maxScore;
    }
}
