package org.example.gradingservice.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import org.example.gradingservice.enums.ReviewAnswerType;
import java.util.UUID;

// Contract nội bộ từ nguồn Answer. Không trả trực tiếp object này ra frontend.
@Getter
@AllArgsConstructor
public class ReviewAnswerContent {
    private final Long tenantId;
    private final UUID answerId;
    private final UUID ownerId;
    private final ReviewAnswerType answerType;
    private final String questionContent;
    private final String answerContent;
    private final String language;
}
