package org.example.gradingservice.service;

import org.example.gradingservice.dto.AnswerReviewResponse;
import org.example.gradingservice.dto.ReviewSubmissionContext;
import org.example.gradingservice.dto.SubmitAnswerReviewRequest;

public interface AnswerReviewService {

    // Context là tham số nội bộ, không phải một phần JSON request.
    AnswerReviewResponse submit(SubmitAnswerReviewRequest request, ReviewSubmissionContext context);
}