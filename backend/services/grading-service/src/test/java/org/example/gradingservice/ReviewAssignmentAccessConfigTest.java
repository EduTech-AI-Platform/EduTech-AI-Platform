package org.example.gradingservice;

import org.example.gradingservice.config.ReviewAssignmentIntegrationConfig;
import org.example.gradingservice.dto.ReviewActor;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.example.gradingservice.service.ReviewActorProvider;
import org.example.gradingservice.service.ReviewAssignmentAccessProvider;
import org.example.gradingservice.helper.DevReviewFixtures;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import java.util.UUID;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ReviewAssignmentAccessConfigTest {
    @Test
    void doesNotGrantAssignmentPermissionOutsideDev() { verify("prod", true, true); }
    @Test
    void doesNotTreatDemoReadPermissionAsManagementPermission() { verify("dev", true, false); }
    @Test
    void requiresConfiguredReviewerAndAnswerIntegration() { verify("dev", false, true); }
    private void verify(String profile, boolean seed, boolean manage) {
        new ApplicationContextRunner().withUserConfiguration(ReviewAssignmentIntegrationConfig.class, DevReviewFixtures.class)
                .withBean(ReviewActorProvider.class, () -> () -> new ReviewActor(DevReviewFixtures.TENANT, DevReviewFixtures.ALICE))
                .withPropertyValues("spring.profiles.active=" + profile, "app.review.dev-seed.enabled=" + seed,
                        "app.review.dev-assignment.enabled=" + manage)
                .run(context -> {
                    assertThatThrownBy(() -> context.getBean(ReviewAssignmentAccessProvider.class)
                            .requireAssigner(UUID.randomUUID(), DevReviewFixtures.BOB)).isInstanceOf(ReviewIntegrationUnavailableException.class);
                    assertThatThrownBy(() -> context.getBean(ReviewAssignmentAccessProvider.class)
                            .requireAutomaticAssigner()).isInstanceOf(ReviewIntegrationUnavailableException.class);
                });
    }
}
