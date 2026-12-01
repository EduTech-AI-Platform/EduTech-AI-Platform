package org.example.gradingservice.service.impl;

import lombok.RequiredArgsConstructor;
import org.example.gradingservice.config.GeminiReviewProperties;
import org.example.gradingservice.dto.SubmissionReviewFormResponse;
import org.example.gradingservice.dto.SubmitSubmissionReviewRequest;
import org.example.gradingservice.helper.ReviewBatchValidator;
import org.example.gradingservice.mapper.DemoAiFormMapper;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Semaphore;

@Service @Profile("local-demo") @RequiredArgsConstructor
@ConditionalOnProperty(name="app.review.demo-submissions.enabled",havingValue="true")
public class DemoSubmittedAiService {
    private static final Set<UUID> ALLOWED = Set.of(UUID.fromString("e0121220-0000-4000-8000-000000000301"),UUID.fromString("e0121220-0000-4000-8000-000000000302"));
    private final DemoAssessmentClient assessment;
    private final DemoAiFormMapper mapper;
    private final GeminiReviewClient gemini;
    private final ReviewBatchValidator validator;
    private final GeminiReviewProperties properties;
    private final Semaphore generation = new Semaphore(1);

    public Result generate(UUID attempt) {
        if (!ALLOWED.contains(attempt)) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        if (!generation.tryAcquire()) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,"Another AI grading request is running");
        try {
            SubmissionReviewFormResponse form = mapper.map(attempt,assessment.load());
            SubmitSubmissionReviewRequest proposal = gemini.generate(form);
            validator.validate(form,proposal);
            return new Result(attempt,properties.getModel(),proposal);
        } finally { generation.release(); }
    }
    @lombok.Getter @lombok.AllArgsConstructor
    public static class Result {
        private final UUID attemptId;
        private final String model;
        private final SubmitSubmissionReviewRequest review;
    }
}
