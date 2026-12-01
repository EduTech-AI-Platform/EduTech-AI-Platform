package org.example.gradingservice.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.example.gradingservice.enums.ReviewAnswerType;
import java.util.UUID;

/** Nội dung bài nộp được cố định tại thời điểm phân công. */
@Embeddable
@Getter
@Setter
@NoArgsConstructor
public class SubmissionReviewAnswer {
    @Column(nullable = false, updatable = false)
    private UUID answerId;
    // Alias bất biến của riêng lượt đánh giá; không cho truy ra Answer/submission gốc qua API khác.
    @Column(updatable = false)
    private UUID publicAnswerId;
    @Column(nullable = false, updatable = false)
    private Integer questionOrder;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false, length = 30)
    private ReviewAnswerType answerType;
    @Column(nullable = false, updatable = false, columnDefinition = "text")
    private String questionContent;
    @Column(nullable = false, updatable = false, columnDefinition = "text")
    private String answerContent;
    @Column(updatable = false)
    private String language;
}
