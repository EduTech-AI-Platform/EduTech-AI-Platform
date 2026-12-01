package org.example.gradingservice.service.impl;

import org.example.gradingservice.config.ReviewAuthProperties;
import org.example.gradingservice.dto.*;
import org.example.gradingservice.enums.ReviewType;
import org.example.gradingservice.exception.ResourceNotFoundException;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.example.gradingservice.helper.ReviewAuthIdentity;
import org.example.gradingservice.mapper.DemoSubmittedReviewMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import java.util.*;

@Component
@Profile("dev & local-demo")
@ConditionalOnProperty(name="app.review.demo-submissions.enabled", havingValue="true")
public class DemoReviewDataAdapter {
    private final DemoAssessmentClient assessment;
    private final DemoSubmittedReviewMapper mapper;
    private final ReviewAuthProperties accounts;
    private final Long instructorUserId;
    private final String instructorEmail;

    public DemoReviewDataAdapter(DemoAssessmentClient assessment, DemoSubmittedReviewMapper mapper,
            ReviewAuthProperties accounts,
            @Value("${app.review.demo-submissions.instructor-auth-user-id:0}") Long instructorUserId,
            @Value("${app.review.demo-submissions.instructor-email:}") String instructorEmail) {
        this.assessment = assessment;
        this.mapper = mapper;
        this.accounts = accounts;
        this.instructorUserId = instructorUserId;
        this.instructorEmail = instructorEmail;
    }

    public List<ReviewSubmittedWork> submitted(Long tenantId, UUID assessmentId) {
        requireScope(tenantId, assessmentId);
        return mapper.map(assessment.load());
    }

    public ReviewAnswerContent answer(Long tenantId, UUID answerId) {
        return submitted(tenantId, DemoSubmittedReviewMapper.ASSESSMENT).stream()
                .flatMap(work -> work.getAnswers().stream()).filter(answer -> answer.getAnswerId().equals(answerId))
                .findFirst().orElseThrow(() -> new ResourceNotFoundException("Submitted sample answer not found"));
    }

    public boolean eligible(ReviewEligibilityContext context) {
        if (context == null || context.getType() == null || context.getReviewerId() == null || context.getOwnerId() == null
                || !DemoSubmittedReviewMapper.TENANT.equals(context.getTenantId())
                || !DemoSubmittedReviewMapper.ASSESSMENT.equals(context.getAssessmentId())) return false;
        List<ReviewSubmittedWork> works = submitted(context.getTenantId(), context.getAssessmentId());
        boolean own = context.getReviewerId().equals(context.getOwnerId());
        if ((context.getType() == ReviewType.SELF) != own || context.getType() == ReviewType.INSTRUCTOR) return false;
        if (works.stream().noneMatch(work -> work.getOwnerId().equals(context.getReviewerId()))) return false;
        return works.stream().anyMatch(work -> work.getOwnerId().equals(context.getOwnerId())
                && work.getSubmissionId().equals(context.getSubmissionId())
                && (context.getAnswerId() == null || work.getAnswers().stream().anyMatch(answer -> answer.getAnswerId().equals(context.getAnswerId()))));
    }

    public ReviewInstructor instructor(Long tenantId, UUID assessmentId) {
        requireScope(tenantId, assessmentId);
        ReviewAuthProperties.Account account = accounts.getAccounts().get(instructorUserId);
        if (instructorEmail == null || instructorEmail.isBlank() || account == null || !tenantId.equals(account.getTenantId()) || !accounts.getActiveTenants().contains(tenantId)
                || !account.getAssessmentIds().contains(assessmentId))
            throw new ReviewIntegrationUnavailableException("Configure the sample instructor Auth user ID, notification contact and assessment scope");
        // Guest participant UUIDs above are not Auth numeric IDs. Only this configured teacher uses Auth identity mapping.
        return new ReviewInstructor(ReviewAuthIdentity.reviewerId(tenantId, instructorUserId), instructorEmail);
    }

    private void requireScope(Long tenantId, UUID assessmentId) {
        if (!DemoSubmittedReviewMapper.TENANT.equals(tenantId) || !DemoSubmittedReviewMapper.ASSESSMENT.equals(assessmentId))
            throw new ReviewIntegrationUnavailableException("Local submission integration supports only the tenant 122 sample assessment; configure an Assessment adapter for other assessments");
    }
}
