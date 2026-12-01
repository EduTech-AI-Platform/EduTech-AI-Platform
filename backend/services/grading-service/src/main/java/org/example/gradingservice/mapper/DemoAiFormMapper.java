package org.example.gradingservice.mapper;

import org.example.gradingservice.dto.*;
import org.example.gradingservice.enums.ReviewAnswerType;
import org.example.gradingservice.enums.ReviewType;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Component @Profile("local-demo")
@ConditionalOnProperty(name="app.review.demo-submissions.enabled",havingValue="true")
public class DemoAiFormMapper {
    public static final UUID ASSESSMENT = UUID.fromString("e0121220-0000-4000-8000-000000000100");
    private static final UUID VERSION = UUID.fromString("e0121220-0000-4000-8000-000000000011");
    public SubmissionReviewFormResponse map(UUID attempt, DemoAssessmentPayload payload) {
        if (payload == null || payload.getSubmissions() == null || payload.getCriteria() == null || payload.getCriteria().size() != 3)
            throw invalid();
        DemoAssessmentPayload.Work work = payload.getSubmissions().stream().filter(item -> attempt.equals(item.getAttemptId())).findFirst().orElseThrow(this::invalid);
        if (!ASSESSMENT.equals(work.getAssessmentId()) || !"SUBMITTED".equals(work.getStatus()) || work.getSubmittedAt() == null
                || work.getAnswers() == null || work.getAnswers().size() != 3) throw invalid();
        List<ReviewSubmissionContext.CriterionSnapshot> criteria = new ArrayList<>();
        Set<UUID> seen = new HashSet<>();
        BigDecimal total = BigDecimal.ZERO;
        for (DemoAssessmentPayload.Criterion item : payload.getCriteria()) {
            if (item.getCriterionId() == null || !seen.add(item.getCriterionId()) || item.getMaxScore() == null
                    || item.getMaxScore().signum() <= 0 || item.getName() == null) throw invalid();
            ReviewSubmissionContext.CriterionSnapshot criterion = new ReviewSubmissionContext.CriterionSnapshot();
            criterion.setCriterionId(item.getCriterionId()); criterion.setName(item.getName()); criterion.setDescription(item.getDescription());
            criterion.setDisplayOrder(criteria.size()+1); criterion.setMaxScore(item.getMaxScore()); criteria.add(criterion);
            total = total.add(item.getMaxScore());
        }
        if (total.compareTo(BigDecimal.TEN) != 0) throw invalid();
        List<SubmissionReviewFormResponse.Answer> answers = new ArrayList<>();
        seen.clear();
        for (DemoAssessmentPayload.Answer item : work.getAnswers()) {
            if (item.getAnswerId() == null || !seen.add(item.getAnswerId()) || item.getQuestionContent() == null || item.getAnswerContent() == null) throw invalid();
            // Reuse validation DTOs only; these IDs do not create assignments or persistent rubric snapshots.
            ReviewRubricResponse rubric = new ReviewRubricResponse(attempt,item.getAnswerId(),ReviewType.INSTRUCTOR,VERSION,VERSION,true,criteria);
            answers.add(new SubmissionReviewFormResponse.Answer(item.getAnswerId(),item.getQuestionOrder(),ReviewAnswerType.ESSAY,
                    item.getQuestionContent(),item.getAnswerContent(),null,true,rubric));
        }
        return new SubmissionReviewFormResponse(attempt,true,ASSESSMENT,work.getAssessmentTitle(),attempt,ReviewType.INSTRUCTOR,answers);
    }
    private ReviewIntegrationUnavailableException invalid() {
        return new ReviewIntegrationUnavailableException("Submitted demo content or rubric is incomplete; no AI grade was generated");
    }
}
