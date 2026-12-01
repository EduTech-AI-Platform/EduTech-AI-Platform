package org.example.gradingservice;

import java.util.UUID;
import org.example.gradingservice.config.ReviewReadIntegrationConfig;
import org.example.gradingservice.dto.ReviewActor;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.example.gradingservice.helper.DevReviewFixtures;
import org.example.gradingservice.service.ReviewActorProvider;
import org.example.gradingservice.service.ReviewAnswerProvider;
import org.example.gradingservice.service.ReviewEligibilityProvider;
import org.example.gradingservice.service.ReviewResultReleaseProvider;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ReviewReadIntegrationConfigTest {
    @Test
    void cannotEnableDemoOutsideDevProfile() {
        verifyDisabled("prod", "true");
    }
    @Test
    void devHardcodesAliceEvenWhenSeedIsDisabled() {
        new ApplicationContextRunner().withUserConfiguration(DevReviewFixtures.class, ReviewReadIntegrationConfig.class)
                .withPropertyValues("spring.profiles.active=dev", "app.review.dev-seed.enabled=false")
                .run(context -> {
                    assertThat(context).doesNotHaveBean(DevReviewFixtures.class);
                    ReviewActor actor = context.getBean(ReviewActorProvider.class).currentReviewer();
                    assertThat(actor.getReviewerId()).isEqualTo(DevReviewFixtures.ALICE);
                    assertThat(actor.getTenantId()).isEqualTo(DevReviewFixtures.TENANT);
                    assertThatThrownBy(() -> context.getBean(ReviewAnswerProvider.class).load(actor.getTenantId(), UUID.randomUUID()))
                            .isInstanceOf(ReviewIntegrationUnavailableException.class);
                });
    }
    @Test
    void defaultProfileDoesNotHardcodeActor() {
        verifyDisabled("default", "false");
    }
    @Test
    void existingAuthAdapterTakesPrecedenceOverDevFallback() {
        ReviewActorProvider real = () -> new ReviewActor(1L, UUID.randomUUID());
        new ApplicationContextRunner().withUserConfiguration(DevReviewFixtures.class, ReviewReadIntegrationConfig.class)
                .withPropertyValues("spring.profiles.active=dev", "app.review.dev-seed.enabled=false")
                .withBean(ReviewActorProvider.class, () -> real)
                .run(context -> assertThat(context.getBean(ReviewActorProvider.class)).isSameAs(real));
    }
    private void verifyDisabled(String profile, String enabled) {
        new ApplicationContextRunner().withUserConfiguration(DevReviewFixtures.class, ReviewReadIntegrationConfig.class)
                .withPropertyValues("spring.profiles.active=" + profile, "app.review.dev-seed.enabled=" + enabled)
                .run(context -> {
                    assertThat(context).doesNotHaveBean(DevReviewFixtures.class);
                    assertThatThrownBy(() -> context.getBean(ReviewActorProvider.class).currentReviewer())
                            .isInstanceOf(ReviewIntegrationUnavailableException.class);
                    assertThatThrownBy(() -> context.getBean(ReviewAnswerProvider.class).load(1L, UUID.randomUUID()))
                            .isInstanceOf(ReviewIntegrationUnavailableException.class);
                    assertThatThrownBy(() -> context.getBean(ReviewEligibilityProvider.class).isEligible(null))
                            .isInstanceOf(ReviewIntegrationUnavailableException.class);
                    assertThatThrownBy(() -> context.getBean(ReviewResultReleaseProvider.class)
                            .isReleased(1L, UUID.randomUUID(), UUID.randomUUID()))
                            .isInstanceOf(ReviewIntegrationUnavailableException.class);
                });
    }
}
