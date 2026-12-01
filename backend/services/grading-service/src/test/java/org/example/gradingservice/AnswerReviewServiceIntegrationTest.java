package org.example.gradingservice;

import org.example.gradingservice.dto.AnswerReviewResponse;
import org.example.gradingservice.dto.ReviewCriterionRequest;
import org.example.gradingservice.dto.ReviewSubmissionContext;
import org.example.gradingservice.dto.SubmitAnswerReviewRequest;
import org.example.gradingservice.enums.ReviewAnswerType;
import org.example.gradingservice.enums.ReviewType;
import org.example.gradingservice.exception.BusinessValidationException;
import org.example.gradingservice.exception.ReviewConflictException;
import org.example.gradingservice.service.AnswerReviewService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;

import java.time.temporal.ChronoUnit;
import java.math.BigDecimal;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

// Override the datasource so tests never connect to the configured PostgreSQL database.
// Do not add @Transactional here: exercise the service's real commit/rollback boundary.
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:review-service-test;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "app.api.title=Grading test",
        "app.api.description=Isolated test configuration",
        "app.api.version=test",
        "app.api.contact.name=Test",
        "app.api.contact.email=test@example.invalid",
        "eureka.client.enabled=false",
        "spring.cloud.discovery.enabled=false",
        "logging.level.org.springframework.boot.security.autoconfigure=ERROR"
})
class AnswerReviewServiceIntegrationTest {

    @Autowired
    private AnswerReviewService answerReviewService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private Long tenantId;
    private UUID reviewerId;
    private UUID answerId;
    private UUID criterionId;

    @BeforeEach
    void setUp() {
        // Delete children first to respect the foreign key.
        jdbcTemplate.update("DELETE FROM answer_review_criteria");
        jdbcTemplate.update("DELETE FROM answer_reviews");

        tenantId = 1L;
        reviewerId = UUID.randomUUID();
        answerId = UUID.randomUUID();
        criterionId = UUID.randomUUID();
    }

    @Test
    void enforcesCriterionCommentLengthBoundary() {
        SubmitAnswerReviewRequest request = createRequest(ReviewType.SELF);
        request.getCriteria().get(0).setComment("a".repeat(2001));
        assertThatThrownBy(() -> answerReviewService.submit(request, createContext()))
                .isInstanceOf(BusinessValidationException.class);
        request.getCriteria().get(0).setComment("a".repeat(2000));
        assertThat(answerReviewService.submit(request, createContext()).getCriteria().get(0).getComment()).hasSize(2000);
    }

    @Test
    void rejectsMissingOrBlankCriterionComments() {
        for (String comment : java.util.Arrays.asList(null, "", "   ", "\n\t")) {
            SubmitAnswerReviewRequest request = createRequest(ReviewType.SELF);
            request.getCriteria().get(0).setComment(comment);
            assertThatThrownBy(() -> answerReviewService.submit(request, createContext()))
                    .isInstanceOf(BusinessValidationException.class);
        }
    }

    @Test
    void databaseRefusesTwoReviewsForTheSameAssignmentAndRollsBackSecondAudit() {
        UUID assignmentId = UUID.randomUUID();
        ReviewSubmissionContext context = createContext();
        context.setAssignmentId(assignmentId);
        answerReviewService.submit(createRequest(ReviewType.SELF), context);
        assertThatThrownBy(() -> answerReviewService.submit(createRequest(ReviewType.SELF), context))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM answer_reviews WHERE assignment_id = ?", Long.class, assignmentId)).isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM review_audit_entries WHERE action = 'ANSWER_REVIEW_SUBMITTED' AND aggregate_id IN (SELECT id FROM answer_reviews WHERE assignment_id = ?)", Long.class, assignmentId)).isEqualTo(1);
    }

    @Test
    void shouldSaveSelfReviewAndCriterion() {
        SubmitAnswerReviewRequest request = createRequest(ReviewType.SELF);
        ReviewSubmissionContext context = createContext();

        AnswerReviewResponse response = answerReviewService.submit(request, context);

        assertThat(response.getId()).isNotNull();
        assertThat(response.getAnswerId()).isEqualTo(answerId);
        assertThat(response.getReviewerId()).isEqualTo(reviewerId);
        assertThat(response.getType()).isEqualTo(ReviewType.SELF);
        assertThat(response.getSubmittedAt()).isNotNull();
        assertThat(response.getRubricSnapshotId()).isEqualTo(context.getRubricSnapshotId());
        assertThat(response.getCriteria()).hasSize(1);
        assertThat(response.getCriteria().get(0).getCriterionId()).isEqualTo(criterionId);
        assertThat(response.getCriteria().get(0).getName()).isEqualTo("OOP");
        assertThat(response.getCriteria().get(0).getComment())
                .isEqualTo("Cần giải thích rõ hơn.");
        assertThat(countRows("answer_reviews")).isEqualTo(1);
        assertThat(countRows("answer_review_criteria")).isEqualTo(1);
    }

    @Test
    void shouldAllowPeerReviewForAnotherLearnersCodingAnswer() {
        SubmitAnswerReviewRequest request = createRequest(ReviewType.PEER);
        ReviewSubmissionContext context = createContext();
        context.setOwnerId(UUID.randomUUID());
        context.setAnswerType(ReviewAnswerType.CODING);

        AnswerReviewResponse response = answerReviewService.submit(request, context);

        assertThat(response.getType()).isEqualTo(ReviewType.PEER);
        assertThat(countRows("answer_reviews")).isEqualTo(1);
    }

    @Test
    void shouldRejectIncorrectSelfAndPeerRelationships() {
        ReviewSubmissionContext context = createContext();

        // SELF cannot target another learner's answer.
        context.setOwnerId(UUID.randomUUID());
        assertThatThrownBy(() -> answerReviewService.submit(
                createRequest(ReviewType.SELF), context))
                .isInstanceOf(AccessDeniedException.class);

        // PEER cannot target the reviewer's own answer.
        context.setOwnerId(reviewerId);
        assertThatThrownBy(() -> answerReviewService.submit(
                createRequest(ReviewType.PEER), context))
                .isInstanceOf(AccessDeniedException.class);

        assertThat(countRows("answer_reviews")).isZero();
    }

    @Test
    void shouldRejectCriterionOutsideAssignedSnapshot() {
        SubmitAnswerReviewRequest request = createRequest(ReviewType.SELF);
        ReviewSubmissionContext context = createContext();
        request.getCriteria().get(0).setCriterionId(UUID.randomUUID());

        assertThatThrownBy(() -> answerReviewService.submit(request, context))
                .isInstanceOf(BusinessValidationException.class);

        assertThat(countRows("answer_reviews")).isZero();
        assertThat(countRows("answer_review_criteria")).isZero();
    }

    @Test
    void shouldRejectNullCriterionItem() {
        SubmitAnswerReviewRequest request = createRequest(ReviewType.SELF);
        ReviewSubmissionContext context = createContext();
        // List.of(null) would throw before the request reaches the service.
        request.setCriteria(Collections.singletonList(null));

        assertThatThrownBy(() -> answerReviewService.submit(request, context))
                .isInstanceOf(BusinessValidationException.class);

        assertThat(countRows("answer_reviews")).isZero();
    }

    @Test
    void shouldRejectDuplicateCriterion() {
        SubmitAnswerReviewRequest request = createRequest(ReviewType.SELF);
        ReviewSubmissionContext context = createContext();
        ReviewCriterionRequest item = request.getCriteria().get(0);
        request.setCriteria(List.of(item, item));

        assertThatThrownBy(() -> answerReviewService.submit(request, context))
                .isInstanceOf(BusinessValidationException.class);

        assertThat(countRows("answer_reviews")).isZero();
    }

    @Test
    void shouldReturnExistingReviewWhenSameRequestIsRetried() {
        SubmitAnswerReviewRequest request = createRequest(ReviewType.SELF);
        ReviewSubmissionContext context = createContext();

        AnswerReviewResponse first = answerReviewService.submit(request, context);
        AnswerReviewResponse retry = answerReviewService.submit(request, context);

        assertThat(retry.getId()).isEqualTo(first.getId());
        // Database timestamp precision can be lower than Instant's nanoseconds.
        assertThat(retry.getSubmittedAt())
                .isCloseTo(first.getSubmittedAt(), within(1, ChronoUnit.MILLIS));
        assertThat(countRows("answer_reviews")).isEqualTo(1);
        assertThat(countRows("answer_review_criteria")).isEqualTo(1);
    }

    @Test
    void shouldRejectSameRequestIdWithDifferentContent() {
        SubmitAnswerReviewRequest request = createRequest(ReviewType.SELF);
        ReviewSubmissionContext context = createContext();
        answerReviewService.submit(request, context);

        request.getCriteria().get(0).setComment("Nội dung khác.");

        assertThatThrownBy(() -> answerReviewService.submit(request, context))
                .isInstanceOf(ReviewConflictException.class);

        assertThat(countRows("answer_reviews")).isEqualTo(1);
        assertThat(countRows("answer_review_criteria")).isEqualTo(1);
    }

    @Test
    void shouldRollbackParentWhenCriterionCannotBeSaved() {
        // Test-only H2 constraint: simulate a child insert failure at flush/commit.
        jdbcTemplate.execute("""
                ALTER TABLE answer_review_criteria
                ADD CONSTRAINT ck_review_test_comment
                CHECK (comment <> 'FORCE_FAILURE')
                """);

        try {
            SubmitAnswerReviewRequest request = createRequest(ReviewType.SELF);
            ReviewSubmissionContext context = createContext();
            request.getCriteria().get(0).setComment("FORCE_FAILURE");

            assertThatThrownBy(() -> answerReviewService.submit(request, context))
                    .isInstanceOf(DataIntegrityViolationException.class);

            assertThat(countRows("answer_reviews")).isZero();
            assertThat(countRows("answer_review_criteria")).isZero();
        } finally {
            jdbcTemplate.execute("""
                    ALTER TABLE answer_review_criteria
                    DROP CONSTRAINT ck_review_test_comment
                    """);
        }
    }

    @Test
    void shouldPersistScoreAndMaximumAndReturnTotal() {
        SubmitAnswerReviewRequest request = createRequest(ReviewType.SELF);
        ReviewSubmissionContext context = createContext();
        AnswerReviewResponse first = answerReviewService.submit(request, context);
        context.getCriteria().get(0).setMaxScore(new BigDecimal("4"));
        // Retry trả snapshot đã lưu, không lấy maxScore hiện tại.
        AnswerReviewResponse retry = answerReviewService.submit(request, context);
        assertThat(first.getTotalScore()).isEqualByComparingTo("7.50");
        assertThat(retry.getCriteria().get(0).getMaxScore()).isEqualByComparingTo("10");
        assertThat(retry.getCriteria().get(0).getScore()).isEqualByComparingTo("7.50");
        assertThat(jdbcTemplate.queryForObject("SELECT score FROM answer_review_criteria", BigDecimal.class))
                .isEqualByComparingTo("7.50");
    }

    @Test
    void shouldRequireScoreAndRejectNegativeExcessivePrecisionAndAboveTen() {
        for (String invalid : new String[]{null, "-0.01", "7.501", "10.01"}) {
            SubmitAnswerReviewRequest request = createRequest(ReviewType.SELF);
            request.getCriteria().get(0).setScore(invalid == null ? null : new BigDecimal(invalid));
            assertThatThrownBy(() -> answerReviewService.submit(request, createContext()))
                    .isInstanceOf(BusinessValidationException.class);
        }
        assertThat(countRows("answer_reviews")).isZero();
    }

    @Test
    void shouldRequireAllCriteriaAndEnforceEachMaximum() {
        ReviewSubmissionContext context = createContext();
        context.getCriteria().get(0).setMaxScore(new BigDecimal("4"));
        ReviewSubmissionContext.CriterionSnapshot second = new ReviewSubmissionContext.CriterionSnapshot();
        second.setCriterionId(UUID.randomUUID());
        second.setName("Explanation");
        second.setDisplayOrder(2);
        second.setMaxScore(new BigDecimal("6"));
        context.setCriteria(List.of(context.getCriteria().get(0), second));
        SubmitAnswerReviewRequest request = createRequest(ReviewType.SELF);
        request.getCriteria().get(0).setScore(new BigDecimal("3"));
        assertThatThrownBy(() -> answerReviewService.submit(request, context))
                .isInstanceOf(BusinessValidationException.class);
        ReviewCriterionRequest secondScore = new ReviewCriterionRequest();
        secondScore.setCriterionId(second.getCriterionId());
        secondScore.setScore(new BigDecimal("4"));
        secondScore.setComment("Reasoned review feedback");
        request.setCriteria(List.of(request.getCriteria().get(0), secondScore));
        request.getCriteria().get(0).setScore(new BigDecimal("4.01"));
        assertThatThrownBy(() -> answerReviewService.submit(request, context))
                .isInstanceOf(BusinessValidationException.class);
        request.getCriteria().get(0).setScore(new BigDecimal("3"));
        AnswerReviewResponse response = answerReviewService.submit(request, context);
        assertThat(response.getTotalScore()).isEqualByComparingTo("7");
        assertThat(response.getCriteria()).hasSize(2);
    }

    @Test
    void shouldRejectSnapshotWithoutTenPointMaximumTotal() {
        for (String invalid : new String[]{null, "0", "-1", "9", "11", "10.001"}) {
            ReviewSubmissionContext context = createContext();
            context.getCriteria().get(0).setMaxScore(invalid == null ? null : new BigDecimal(invalid));
            assertThatThrownBy(() -> answerReviewService.submit(createRequest(ReviewType.SELF), context))
                    .isInstanceOf(ReviewIntegrationUnavailableException.class);
        }
        ReviewSubmissionContext empty = createContext();
        empty.setCriteria(List.of());
        assertThatThrownBy(() -> answerReviewService.submit(createRequest(ReviewType.SELF), empty))
                .isInstanceOf(ReviewIntegrationUnavailableException.class);
        assertThat(countRows("answer_reviews")).isZero();
    }

    @Test
    void shouldRejectChangedScoreOnRetryButAllowEquivalentDecimalScale() {
        SubmitAnswerReviewRequest request = createRequest(ReviewType.SELF);
        ReviewSubmissionContext context = createContext();
        AnswerReviewResponse first = answerReviewService.submit(request, context);
        request.getCriteria().get(0).setScore(new BigDecimal("7.5"));
        assertThat(answerReviewService.submit(request, context).getId()).isEqualTo(first.getId());
        request.getCriteria().get(0).setScore(new BigDecimal("8"));
        assertThatThrownBy(() -> answerReviewService.submit(request, context))
                .isInstanceOf(ReviewConflictException.class);
        assertThat(countRows("answer_reviews")).isEqualTo(1);
    }

    @Test
    void shouldAllowZeroAndFullScoresButRejectEmptyCriteria() {
        for (String score : new String[]{"0", "10"}) {
            SubmitAnswerReviewRequest request = createRequest(ReviewType.SELF);
            request.getCriteria().get(0).setScore(new BigDecimal(score));
            assertThat(answerReviewService.submit(request, createContext()).getTotalScore())
                    .isEqualByComparingTo(score);
        }
        SubmitAnswerReviewRequest empty = createRequest(ReviewType.SELF);
        empty.setCriteria(List.of());
        assertThatThrownBy(() -> answerReviewService.submit(empty, createContext()))
                .isInstanceOf(BusinessValidationException.class);
    }

    private SubmitAnswerReviewRequest createRequest(ReviewType type) {
        ReviewCriterionRequest criterion = new ReviewCriterionRequest();
        criterion.setCriterionId(criterionId);
        criterion.setComment("Cần giải thích rõ hơn.");
        criterion.setScore(new BigDecimal("7.50"));

        SubmitAnswerReviewRequest request = new SubmitAnswerReviewRequest();
        request.setRequestId(UUID.randomUUID());
        request.setAnswerId(answerId);
        request.setType(type);
        request.setCriteria(List.of(criterion));
        return request;
    }

    private ReviewSubmissionContext createContext() {
        ReviewSubmissionContext.CriterionSnapshot criterion =
                new ReviewSubmissionContext.CriterionSnapshot();
        criterion.setCriterionId(criterionId);
        criterion.setName("OOP");
        criterion.setDescription("Áp dụng nguyên lý hướng đối tượng.");
        criterion.setDisplayOrder(1);
        criterion.setMaxScore(BigDecimal.TEN);

        ReviewSubmissionContext context = new ReviewSubmissionContext();
        context.setTenantId(tenantId);
        context.setReviewerId(reviewerId);
        context.setAnswerId(answerId);
        context.setOwnerId(reviewerId);
        context.setAnswerType(ReviewAnswerType.ESSAY);
        // Fixture only: never use this as an authorization provider in production.
        context.setEligible(true);
        context.setReviewWindowOpen(true);
        context.setRubricVersionId(UUID.randomUUID());
        context.setRubricSnapshotId(UUID.randomUUID());
        context.setCriteria(List.of(criterion));
        return context;
    }

    private long countRows(String tableName) {
        // Only constant table names from this test are used, never user input.
        Long count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM " + tableName, Long.class);
        return count == null ? 0L : count;
    }
}
