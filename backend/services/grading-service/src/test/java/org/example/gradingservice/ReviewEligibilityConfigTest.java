package org.example.gradingservice;

import org.example.gradingservice.config.ReviewReadIntegrationConfig;
import org.example.gradingservice.dto.ReviewEligibilityContext;
import org.example.gradingservice.enums.ReviewType;
import org.example.gradingservice.helper.DevReviewFixtures;
import org.example.gradingservice.service.ReviewEligibilityProvider;
import org.example.gradingservice.service.ReviewResultReleaseProvider;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;

class ReviewEligibilityConfigTest {
    private ApplicationContextRunner demo() {
        return new ApplicationContextRunner().withUserConfiguration(DevReviewFixtures.class, ReviewReadIntegrationConfig.class)
                .withPropertyValues("spring.profiles.active=dev", "app.review.dev-seed.enabled=true");
    }
    private ReviewEligibilityContext context(UUID reviewer) {
        return new ReviewEligibilityContext(DevReviewFixtures.TENANT, DevReviewFixtures.ASSESSMENT, DevReviewFixtures.ALICE_SUBMISSION,
                null, reviewer, DevReviewFixtures.ALICE, ReviewType.PEER);
    }
    @Test void demoChecksParticipantMembershipAndSelfPeerRelationships() {
        demo().run(app -> {
            ReviewEligibilityProvider provider = app.getBean(ReviewEligibilityProvider.class);
            assertThat(provider.isEligible(context(DevReviewFixtures.BOB))).isTrue();
            assertThat(provider.isEligible(context(DevReviewFixtures.CHARLIE))).isFalse();
            assertThat(provider.isEligible(context(DevReviewFixtures.ALICE))).isFalse();
            assertThat(provider.isEligible(context(DevReviewFixtures.OTHER_USER))).isFalse();
            assertThat(provider.isEligible(context(null))).isFalse();
        });
    }
    @Test void demoRejectsWrongAssessmentAndSubmissionInsteadOfTrustingAnAssignment() {
        demo().run(app -> {
            ReviewEligibilityProvider provider = app.getBean(ReviewEligibilityProvider.class);
            assertThat(provider.isEligible(new ReviewEligibilityContext(DevReviewFixtures.TENANT, UUID.randomUUID(), DevReviewFixtures.ALICE_SUBMISSION,
                    null, DevReviewFixtures.BOB, DevReviewFixtures.ALICE, ReviewType.PEER))).isFalse();
            assertThat(provider.isEligible(new ReviewEligibilityContext(DevReviewFixtures.TENANT, DevReviewFixtures.ASSESSMENT, DevReviewFixtures.BOB_SUBMISSION,
                    null, DevReviewFixtures.BOB, DevReviewFixtures.ALICE, ReviewType.PEER))).isFalse();
        });
    }
    @Test void demoResultsRemainUnreleasedUnlessExplicitlyEnabled() {
        demo().run(app -> assertThat(app.getBean(ReviewResultReleaseProvider.class).isReleased(
                DevReviewFixtures.TENANT, DevReviewFixtures.ASSESSMENT, DevReviewFixtures.ALICE_SUBMISSION)).isFalse());
        demo().withPropertyValues("app.review.dev-results-released=true").run(app -> {
            ReviewResultReleaseProvider provider = app.getBean(ReviewResultReleaseProvider.class);
            assertThat(provider.isReleased(DevReviewFixtures.TENANT, DevReviewFixtures.ASSESSMENT, DevReviewFixtures.ALICE_SUBMISSION)).isTrue();
            assertThat(provider.isReleased(DevReviewFixtures.TENANT, DevReviewFixtures.ASSESSMENT, UUID.randomUUID())).isFalse();
        });
    }
    @Test void realEligibilityAndReleaseAdaptersTakePrecedenceOverDemoDefaults() {
        ReviewEligibilityProvider real = context -> false;
        ReviewResultReleaseProvider release = (tenant, assessment, submission) -> false;
        demo().withBean(ReviewEligibilityProvider.class, () -> real).withBean(ReviewResultReleaseProvider.class, () -> release)
                .run(app -> {
                    assertThat(app.getBean(ReviewEligibilityProvider.class)).isSameAs(real);
                    assertThat(app.getBean(ReviewResultReleaseProvider.class)).isSameAs(release);
                });
    }
}
