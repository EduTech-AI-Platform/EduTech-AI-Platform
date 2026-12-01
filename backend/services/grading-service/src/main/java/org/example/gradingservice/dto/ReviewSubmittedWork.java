package org.example.gradingservice.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import java.util.List;
import java.util.UUID;

/** Một lần nộp của một học viên; answers theo thứ tự câu hỏi, không phải đáp án chuẩn. */
@Getter
@AllArgsConstructor
public class ReviewSubmittedWork {
    private final Long tenantId;
    private final UUID assessmentId;
    private final String assessmentTitle;
    private final UUID submissionId;
    private final UUID ownerId;
    private final List<ReviewAnswerContent> answers;
}
