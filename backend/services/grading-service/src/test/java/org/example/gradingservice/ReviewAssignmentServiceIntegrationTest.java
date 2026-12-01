package org.example.gradingservice;

import java.net.URI;
import java.net.http.*;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.function.Supplier;
import org.example.gradingservice.dto.CreateReviewAssignmentRequest;
import org.example.gradingservice.dto.CreateReviewAssignmentResponse;
import org.example.gradingservice.enums.ReviewType;
import org.example.gradingservice.exception.BusinessValidationException;
import org.example.gradingservice.exception.ResourceNotFoundException;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.example.gradingservice.helper.DevReviewFixtures;
import org.example.gradingservice.service.ReviewAssignmentService;
import org.example.gradingservice.service.impl.AssignedReviewWorkflowService;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@ActiveProfiles("dev")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK, properties = {
        "app.review.dev-seed.enabled=true",
        "app.review.dev-assignment.enabled=true",
        "spring.datasource.url=jdbc:h2:mem:review-assignment-api-test;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "app.api.title=Grading test", "app.api.description=Isolated test configuration",
        "app.api.version=test", "app.api.contact.name=Test", "app.api.contact.email=test@example.invalid",
        "eureka.client.enabled=false", "spring.cloud.discovery.enabled=false",
        "logging.level.org.springframework.boot.security.autoconfigure=ERROR"
})
class ReviewAssignmentServiceIntegrationTest {
    private static final AssessmentRubricTestServer ASSESSMENT = new AssessmentRubricTestServer();
    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) { registry.add("app.review.assessment.base-url", ASSESSMENT::baseUrl); }
    @AfterAll static void closeServer() { ASSESSMENT.close(); }
    @Autowired private JdbcTemplate jdbc;
    @Autowired private ReviewAssignmentService assignments;
    @Autowired private AssignedReviewWorkflowService workflow;

    @BeforeEach
    void cleanIsolatedDatabase() {
        for (String table : List.of("answer_review_criteria", "answer_reviews", "review_snapshot_criteria", "review_rubric_snapshots", "review_assignments")) {
            jdbc.update("DELETE FROM " + table);
        }
        ASSESSMENT.status = 200;
        ASSESSMENT.overrideBody = null;
    }
    @Test
    void createsSelfAssignmentAndCapturesSnapshot() {
        CreateReviewAssignmentResponse result = as(DevReviewFixtures.ALICE, () -> assignments.create(request(DevReviewFixtures.ALICE, "SELF")));
        assertThat(result.getAssignmentId()).isNotNull();
        assertThat(result.getRubricId().toString()).isEqualTo(AssessmentRubricTestServer.RUBRIC_ONE);
        assertThat(as(DevReviewFixtures.ALICE, () -> workflow.getRubric(result.getAssignmentId())).getRubricSnapshotId())
                .isEqualTo(result.getRubricSnapshotId());
        assertThat(count("review_assignments")).isEqualTo(1);
        assertThat(count("review_snapshot_criteria")).isEqualTo(3);
    }
    @Test
    void assignsPeerToBobAndAuditsAliceAsTheAssigner() {
        CreateReviewAssignmentResponse result = as(DevReviewFixtures.ALICE, () -> assignments.create(request(DevReviewFixtures.BOB, "PEER")));
        UUID id = result.getAssignmentId();
        assertThat(jdbc.queryForObject("SELECT created_by FROM review_assignments WHERE id = ?", UUID.class, id)).isEqualTo(DevReviewFixtures.ALICE);
        assertThat(jdbc.queryForObject("SELECT created_by FROM review_rubric_snapshots WHERE assignment_id = ?", UUID.class, id)).isEqualTo(DevReviewFixtures.ALICE);
        assertThat(as(DevReviewFixtures.BOB, () -> workflow.getRubric(id)).getAssignmentId()).isEqualTo(id);
        assertThatThrownBy(() -> as(DevReviewFixtures.ALICE, () -> workflow.getRubric(id))).isInstanceOf(ResourceNotFoundException.class);
    }
    @Test
    void refusesUnauthorizedAssignerAndUnknownOrCrossTenantReviewer() {
        assertThatThrownBy(() -> as(DevReviewFixtures.BOB, () -> assignments.create(request(DevReviewFixtures.ALICE, "SELF")))).isInstanceOf(AccessDeniedException.class);
        for (UUID reviewer : List.of(UUID.randomUUID(), DevReviewFixtures.OTHER_USER)) {
            assertThatThrownBy(() -> as(DevReviewFixtures.ALICE, () -> assignments.create(request(reviewer, "PEER")))).isInstanceOf(ResourceNotFoundException.class);
        }
        assertThat(count("review_assignments")).isZero();
    }
    @Test
    void refusesInvalidSelfPeerRelationshipsAndPastDeadline() {
        assertThatThrownBy(() -> as(DevReviewFixtures.ALICE, () -> assignments.create(request(DevReviewFixtures.BOB, "SELF")))).isInstanceOf(BusinessValidationException.class);
        assertThatThrownBy(() -> as(DevReviewFixtures.ALICE, () -> assignments.create(request(DevReviewFixtures.ALICE, "PEER")))).isInstanceOf(BusinessValidationException.class);
        CreateReviewAssignmentRequest past = request(DevReviewFixtures.ALICE, "SELF");
        past.setDueAt(Instant.now().minus(1, ChronoUnit.DAYS));
        assertThatThrownBy(() -> as(DevReviewFixtures.ALICE, () -> assignments.create(past))).isInstanceOf(BusinessValidationException.class);
    }
    @Test
    void rollsBackAssignmentWhenAssessmentCannotProvideRubric() {
        for (int status : new int[]{404, 500}) {
            ASSESSMENT.status = status;
            assertThatThrownBy(() -> as(DevReviewFixtures.ALICE, () -> assignments.create(request(DevReviewFixtures.ALICE, "SELF")))).isInstanceOf(ReviewIntegrationUnavailableException.class);
            assertThat(count("review_assignments")).isZero();
            assertThat(count("review_rubric_snapshots")).isZero();
        }
    }
    @Test
    void rejectsAnswerOrRubricFromAnotherTenantWithoutSavingAnything() {
        CreateReviewAssignmentRequest foreign = request(DevReviewFixtures.ALICE, "SELF");
        foreign.setAnswerId(DevReviewFixtures.OTHER_ANSWER);
        assertThatThrownBy(() -> as(DevReviewFixtures.ALICE, () -> assignments.create(foreign))).isInstanceOf(ResourceNotFoundException.class);
        ASSESSMENT.overrideBody = AssessmentRubricTestServer.validBody(DevReviewFixtures.OTHER_TENANT.toString(), AssessmentRubricTestServer.RUBRIC_ONE);
        assertThatThrownBy(() -> as(DevReviewFixtures.ALICE, () -> assignments.create(request(DevReviewFixtures.ALICE, "SELF")))).isInstanceOf(ReviewIntegrationUnavailableException.class);
        assertThat(count("review_assignments")).isZero();
    }
    private CreateReviewAssignmentRequest request(UUID reviewer, String type) {
        CreateReviewAssignmentRequest request = new CreateReviewAssignmentRequest();
        request.setAnswerId(DevReviewFixtures.ALICE_ANSWER);
        request.setReviewerId(reviewer);
        request.setType(ReviewType.valueOf(type));
        request.setRubricId(UUID.fromString(AssessmentRubricTestServer.RUBRIC_ONE));
        request.setVersionNumber(1);
        request.setDueAt(Instant.now().plus(1, ChronoUnit.DAYS));
        return request;
    }
    private <T> T as(UUID user, Supplier<T> action) {
        MockHttpServletRequest http = new MockHttpServletRequest();
        http.addHeader("X-Dev-User", user.toString());
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(http));
        try { return action.get(); } finally { RequestContextHolder.resetRequestAttributes(); }
    }
    private long count(String table) { return jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Long.class); }
}
