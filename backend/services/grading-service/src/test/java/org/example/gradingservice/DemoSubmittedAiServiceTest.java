package org.example.gradingservice;

import org.example.gradingservice.config.GeminiReviewProperties;
import org.example.gradingservice.dto.*;
import org.example.gradingservice.helper.ReviewBatchValidator;
import org.example.gradingservice.mapper.DemoAiFormMapper;
import org.example.gradingservice.service.impl.*;
import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class DemoSubmittedAiServiceTest {
    private final UUID attempt = UUID.fromString("e0121220-0000-4000-8000-000000000301");
    private final DemoAssessmentClient assessment = mock(DemoAssessmentClient.class);
    private final GeminiReviewClient gemini = mock(GeminiReviewClient.class);
    private final ReviewBatchValidator validator = mock(ReviewBatchValidator.class);
    private final GeminiReviewProperties properties = new GeminiReviewProperties();
    private final DemoSubmittedAiService service = new DemoSubmittedAiService(assessment,new DemoAiFormMapper(),gemini,validator,properties);
    private DemoAssessmentPayload payload() {
        DemoAssessmentPayload payload = new DemoAssessmentPayload();
        payload.setCriteria(List.of(5,3,2).stream().map(score -> {
            DemoAssessmentPayload.Criterion c = new DemoAssessmentPayload.Criterion(); c.setCriterionId(UUID.randomUUID());
            c.setName("Criterion"); c.setMaxScore(BigDecimal.valueOf(score)); return c;
        }).toList());
        DemoAssessmentPayload.Work work = new DemoAssessmentPayload.Work(); work.setAttemptId(attempt);
        work.setAssessmentId(DemoAiFormMapper.ASSESSMENT); work.setStatus("SUBMITTED"); work.setSubmittedAt(Instant.now());
        work.setAssessmentTitle("Java");
        work.setAnswers(List.of(1,2,3).stream().map(index -> {
            DemoAssessmentPayload.Answer a = new DemoAssessmentPayload.Answer(); a.setAnswerId(UUID.randomUUID());
            a.setQuestionOrder(index); a.setQuestionContent("Saved question "+index); a.setAnswerContent("Actual saved answer "+index); return a;
        }).toList());
        payload.setSubmissions(List.of(work)); return payload;
    }
    @Test void onlyUsesServerLoadedAnswersAndReturnsValidatedProviderScores() {
        properties.setModel("test-model"); when(assessment.load()).thenReturn(payload());
        SubmitSubmissionReviewRequest proposal = new SubmitSubmissionReviewRequest();
        when(gemini.generate(any())).thenReturn(proposal);
        DemoSubmittedAiService.Result result = service.generate(attempt);
        assertThat(result.getReview()).isSameAs(proposal); assertThat(result.getModel()).isEqualTo("test-model");
        verify(gemini).generate(argThat(form -> form.getAnswers().size()==3
                && form.getAnswers().get(0).getAnswerContent().equals("Actual saved answer 1")));
        verify(validator).validate(any(),same(proposal));
    }
    @Test void rejectsArbitraryAttemptBeforeReadingOrCallingGemini() {
        assertThatThrownBy(() -> service.generate(UUID.randomUUID())).isInstanceOf(org.springframework.web.server.ResponseStatusException.class);
        verifyNoInteractions(assessment,gemini,validator);
    }
    @Test void refusesUnsubmittedOrWrongAssessmentContent() {
        DemoAssessmentPayload payload = payload(); payload.getSubmissions().get(0).setStatus("IN_PROGRESS");
        when(assessment.load()).thenReturn(payload);
        assertThatThrownBy(() -> service.generate(attempt)).hasMessageContaining("incomplete");
        payload.getSubmissions().get(0).setStatus("SUBMITTED"); payload.getSubmissions().get(0).setAssessmentId(UUID.randomUUID());
        assertThatThrownBy(() -> service.generate(attempt)).hasMessageContaining("incomplete");
        verifyNoInteractions(gemini);
    }
    @Test void refusesMissingRubricScoresAndReleasesSlotAfterFailure() {
        DemoAssessmentPayload payload = payload(); payload.getCriteria().get(0).setMaxScore(null);
        when(assessment.load()).thenReturn(payload);
        assertThatThrownBy(() -> service.generate(attempt)).hasMessageContaining("incomplete");
        assertThatThrownBy(() -> service.generate(attempt)).hasMessageContaining("incomplete");
        verifyNoInteractions(gemini);
    }
}
