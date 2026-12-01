package org.example.gradingservice.config;

import org.example.gradingservice.dto.ReviewActor;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.example.gradingservice.helper.DevReviewFixtures;
import org.example.gradingservice.helper.ReviewPermissionGuard;
import org.example.gradingservice.service.ReviewActorProvider;
import org.example.gradingservice.service.ReviewAnswerProvider;
import org.example.gradingservice.service.ReviewEligibilityProvider;
import org.example.gradingservice.service.ReviewResultReleaseProvider;
import org.example.gradingservice.service.ReviewSubmittedWorkProvider;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;

@Configuration
public class ReviewReadIntegrationConfig {
    @Bean
    @ConditionalOnMissingBean(ReviewEligibilityProvider.class)
    public ReviewEligibilityProvider reviewEligibilityProvider(ObjectProvider<DevReviewFixtures> fixtures, ObjectProvider<org.example.gradingservice.service.impl.DemoReviewDataAdapter> localData) {
        return context -> {
            DevReviewFixtures demo = fixtures.getIfAvailable();
            if (demo == null && localData.getIfAvailable() != null) return localData.getObject().eligible(context);
            if (demo == null) throw new ReviewIntegrationUnavailableException("Review eligibility integration is not configured yet");
            return demo.isEligible(context);
        };
    }

    @Bean
    @ConditionalOnMissingBean(ReviewResultReleaseProvider.class)
    public ReviewResultReleaseProvider reviewResultReleaseProvider(
            ObjectProvider<DevReviewFixtures> fixtures, Environment environment) {
        return (tenantId, assessmentId, submissionId) -> {
            DevReviewFixtures demo = fixtures.getIfAvailable();
            if (demo == null) throw new ReviewIntegrationUnavailableException("Review result release integration is not configured yet");
            boolean known = demo.getSubmittedWorks(tenantId, assessmentId).stream().anyMatch(work -> work.getSubmissionId().equals(submissionId));
            return known && environment.getProperty("app.review.dev-results-released", Boolean.class, false);
        };
    }

    @Bean
    @ConditionalOnMissingBean(ReviewSubmittedWorkProvider.class)
    public ReviewSubmittedWorkProvider reviewSubmittedWorkProvider(
            ObjectProvider<DevReviewFixtures> fixtures, ObjectProvider<org.example.gradingservice.service.impl.DemoReviewDataAdapter> localData) {
        return (tenantId, assessmentId) -> {
            DevReviewFixtures demo = fixtures.getIfAvailable();
            if (demo == null && localData.getIfAvailable() != null) return localData.getObject().submitted(tenantId, assessmentId);
            if (demo == null) throw new ReviewIntegrationUnavailableException("Submitted assessment integration is not configured yet");
            return demo.getSubmittedWorks(tenantId, assessmentId);
        };
    }

    @Bean
    @ConditionalOnMissingBean(ReviewActorProvider.class)
    public ReviewActorProvider reviewActorProvider(ObjectProvider<DevReviewFixtures> fixtures, Environment environment,
            ObjectProvider<ReviewPermissionGuard> permissions) {
        DevReviewFixtures demo = fixtures.getIfAvailable();
        if (demo != null) return demo::currentReviewer;
        if (environment.acceptsProfiles(Profiles.of("dev")) && !environment.getProperty("app.review.auth.enabled",Boolean.class,false)) {
            // Tạm cố định Alice + tenant demo để test API khi Auth chưa tích hợp.
            // Không phụ thuộc cờ seed và không tự ghi dữ liệu vào database.
            return () -> new ReviewActor(DevReviewFixtures.TENANT, DevReviewFixtures.ALICE);
        }
        return () -> {
            ReviewPermissionGuard guard = permissions.getIfAvailable();
            if (guard == null) throw new ReviewIntegrationUnavailableException("Review actor integration is not configured yet");
            return guard.authenticatedActor();
        };
    }

    @Bean
    @ConditionalOnMissingBean(ReviewAnswerProvider.class)
    public ReviewAnswerProvider reviewAnswerProvider(ObjectProvider<DevReviewFixtures> fixtures, ObjectProvider<org.example.gradingservice.service.impl.DemoReviewDataAdapter> localData) {
        DevReviewFixtures demo = fixtures.getIfAvailable();
        if (demo != null) return demo::load;
        if (localData.getIfAvailable() != null) return localData.getObject()::answer;
        return (tenantId, answerId) -> {
            throw new ReviewIntegrationUnavailableException("Review answer integration is not configured yet");
        };
    }
}
