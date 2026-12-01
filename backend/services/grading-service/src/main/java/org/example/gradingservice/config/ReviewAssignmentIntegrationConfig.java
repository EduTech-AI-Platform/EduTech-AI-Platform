package org.example.gradingservice.config;

import java.util.UUID;
import org.example.gradingservice.dto.ReviewActor;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.example.gradingservice.helper.DevReviewFixtures;
import org.example.gradingservice.helper.ReviewPermissionGuard;
import org.example.gradingservice.enums.ReviewPermission;
import org.example.gradingservice.service.ReviewActorProvider;
import org.example.gradingservice.service.ReviewAssignmentAccessProvider;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.security.access.AccessDeniedException;

@Configuration
public class ReviewAssignmentIntegrationConfig {
    @Bean
    @ConditionalOnMissingBean(ReviewAssignmentAccessProvider.class)
    public ReviewAssignmentAccessProvider reviewAssignmentAccessProvider(Environment environment,
            ReviewActorProvider actors, ObjectProvider<DevReviewFixtures> fixtures, ObjectProvider<ReviewPermissionGuard> permissions) {
        return new ReviewAssignmentAccessProvider() {
            @Override
            public ReviewActor requireAutomaticAssigner() { return manager(); }

            @Override
            public ReviewActor requireAssigner(UUID answerId, UUID reviewerId) {
                ReviewActor actor = manager();
                DevReviewFixtures demo = fixtures.getIfAvailable();
                if (demo != null) demo.validateReviewer(actor.getTenantId(), reviewerId);
                return actor;
            }

            private ReviewActor manager() {
                DevReviewFixtures demo = fixtures.getIfAvailable();
                if (!environment.acceptsProfiles(Profiles.of("dev")) || demo == null
                        || !environment.getProperty("app.review.dev-assignment.enabled", Boolean.class, false)) {
                    if (environment.acceptsProfiles(Profiles.of("dev")) && !environment.getProperty("app.review.auth.enabled",Boolean.class,false))
                        throw new ReviewIntegrationUnavailableException("Development assignment integration is not enabled");
                    ReviewPermissionGuard guard = permissions.getIfAvailable();
                    if (guard == null) throw new ReviewIntegrationUnavailableException("Review assignment permission integration is not configured yet");
                    ReviewActor actor = actors.currentReviewer();
                    guard.require(actor, ReviewPermission.ASSIGN, null);
                    return actor;
                }
                ReviewActor actor = actors.currentReviewer();
                if (actor == null || !DevReviewFixtures.ALICE.equals(actor.getReviewerId())
                        || !DevReviewFixtures.TENANT.equals(actor.getTenantId())) {
                    throw new AccessDeniedException("Development user is not allowed to assign reviews");
                }
                return actor;
            }
        };
    }
}
