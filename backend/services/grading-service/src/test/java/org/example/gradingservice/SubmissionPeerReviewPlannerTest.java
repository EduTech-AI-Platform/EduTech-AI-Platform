package org.example.gradingservice;

import org.example.gradingservice.dto.ReviewAnswerContent;
import org.example.gradingservice.dto.ReviewSubmittedWork;
import org.example.gradingservice.enums.ReviewAnswerType;
import org.example.gradingservice.exception.BusinessValidationException;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.example.gradingservice.helper.DevReviewFixtures;
import org.example.gradingservice.helper.SubmissionPeerReviewPlanner;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.assertj.core.api.Assertions.*;

class SubmissionPeerReviewPlannerTest {
    private final SubmissionPeerReviewPlanner planner = new SubmissionPeerReviewPlanner();
    private final DevReviewFixtures fixtures = new DevReviewFixtures();
    private List<ReviewSubmittedWork> works() { return fixtures.getSubmittedWorks(DevReviewFixtures.TENANT, DevReviewFixtures.ASSESSMENT); }
    @Test void allQuestionsShareOnePeerAndSourceOrderDoesNotChangeTheRing() {
        List<ReviewSubmittedWork> source = works();
        Map<UUID, UUID> plan = planner.plan(DevReviewFixtures.TENANT, DevReviewFixtures.ASSESSMENT, source);
        assertThat(plan).containsEntry(DevReviewFixtures.ALICE_SUBMISSION, DevReviewFixtures.BOB)
                .containsEntry(DevReviewFixtures.BOB_SUBMISSION, DevReviewFixtures.ALICE);
        assertThat(planner.plan(DevReviewFixtures.TENANT, DevReviewFixtures.ASSESSMENT, List.of(source.get(1), source.get(0)))).isEqualTo(plan);
    }
    @Test void anotherAssessmentAndAnotherTenantAreRejectedEvenWithValidAnswers() {
        ReviewSubmittedWork alice = works().get(0);
        ReviewSubmittedWork otherAssessment = new ReviewSubmittedWork(alice.getTenantId(), UUID.randomUUID(), alice.getAssessmentTitle(),
                alice.getSubmissionId(), alice.getOwnerId(), alice.getAnswers());
        assertThatThrownBy(() -> planner.plan(DevReviewFixtures.TENANT, DevReviewFixtures.ASSESSMENT, List.of(otherAssessment, works().get(1))))
                .isInstanceOf(ReviewIntegrationUnavailableException.class);
        ReviewSubmittedWork otherTenant = new ReviewSubmittedWork(DevReviewFixtures.OTHER_TENANT, alice.getAssessmentId(), alice.getAssessmentTitle(),
                alice.getSubmissionId(), alice.getOwnerId(), alice.getAnswers());
        assertThatThrownBy(() -> planner.plan(DevReviewFixtures.TENANT, DevReviewFixtures.ASSESSMENT, List.of(otherTenant, works().get(1))))
                .isInstanceOf(ReviewIntegrationUnavailableException.class);
    }
    @Test void multipleAttemptsOfOneOwnerAndAnswersOfAnotherOwnerAreRejected() {
        ReviewSubmittedWork alice = works().get(0);
        ReviewSubmittedWork duplicateOwner = new ReviewSubmittedWork(alice.getTenantId(), alice.getAssessmentId(), alice.getAssessmentTitle(),
                UUID.randomUUID(), alice.getOwnerId(), works().get(1).getAnswers());
        assertThatThrownBy(() -> planner.plan(DevReviewFixtures.TENANT, DevReviewFixtures.ASSESSMENT, List.of(alice, duplicateOwner)))
                .isInstanceOf(ReviewIntegrationUnavailableException.class);
        ReviewSubmittedWork wrongOwner = new ReviewSubmittedWork(alice.getTenantId(), alice.getAssessmentId(), alice.getAssessmentTitle(),
                alice.getSubmissionId(), alice.getOwnerId(), works().get(1).getAnswers());
        assertThatThrownBy(() -> planner.plan(DevReviewFixtures.TENANT, DevReviewFixtures.ASSESSMENT, List.of(wrongOwner, works().get(1))))
                .isInstanceOf(ReviewIntegrationUnavailableException.class);
    }
    @Test void insufficientOwnersAndDuplicateAnswerIdsAreRejected() {
        assertThatThrownBy(() -> planner.plan(DevReviewFixtures.TENANT, DevReviewFixtures.ASSESSMENT, List.of(works().get(0))))
                .isInstanceOf(BusinessValidationException.class);
        ReviewSubmittedWork alice = works().get(0);
        ReviewSubmittedWork duplicate = new ReviewSubmittedWork(alice.getTenantId(), alice.getAssessmentId(), alice.getAssessmentTitle(),
                alice.getSubmissionId(), alice.getOwnerId(), List.of(alice.getAnswers().get(0), alice.getAnswers().get(0)));
        assertThatThrownBy(() -> planner.plan(DevReviewFixtures.TENANT, DevReviewFixtures.ASSESSMENT, List.of(duplicate, works().get(1))))
                .isInstanceOf(ReviewIntegrationUnavailableException.class);
    }
    @Test void multipleChoiceCanBeDisplayedButDoesNotBecomeAReviewableAnswer() {
        ReviewSubmittedWork alice = works().get(0);
        List<ReviewAnswerContent> answers = new ArrayList<>(alice.getAnswers());
        answers.add(new ReviewAnswerContent(alice.getTenantId(), UUID.randomUUID(), alice.getOwnerId(), ReviewAnswerType.MULTIPLE_CHOICE,
                "Java là ngôn ngữ lập trình?", "Có", null));
        ReviewSubmittedWork mixed = new ReviewSubmittedWork(alice.getTenantId(), alice.getAssessmentId(), alice.getAssessmentTitle(),
                alice.getSubmissionId(), alice.getOwnerId(), answers);
        assertThat(planner.plan(DevReviewFixtures.TENANT, DevReviewFixtures.ASSESSMENT, List.of(mixed, works().get(1)))).hasSize(2);
        assertThat(SubmissionPeerReviewPlanner.isReviewable(ReviewAnswerType.MULTIPLE_CHOICE)).isFalse();
    }
}
