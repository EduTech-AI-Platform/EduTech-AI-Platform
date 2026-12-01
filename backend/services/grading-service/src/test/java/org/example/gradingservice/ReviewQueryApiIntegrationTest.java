package org.example.gradingservice;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;
import org.example.gradingservice.helper.DevReviewFixtures;
import org.example.gradingservice.service.impl.DevReviewDataSeeder;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import static org.assertj.core.api.Assertions.assertThat;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@ActiveProfiles("dev")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "app.review.dev-seed.enabled=true",
        "app.review.dev-assignment-seed.enabled=true",
        "spring.datasource.url=jdbc:h2:mem:review-query-test;DB_CLOSE_DELAY=-1",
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
class ReviewQueryApiIntegrationTest {
    private static final AssessmentRubricTestServer ASSESSMENT = new AssessmentRubricTestServer();

    @DynamicPropertySource
    static void assessmentProperties(DynamicPropertyRegistry properties) {
        properties.add("app.review.assessment.base-url", ASSESSMENT::baseUrl);
        properties.add("app.review.assessment.selections[" + DevReviewFixtures.TENANT + "].rubric-id", () -> AssessmentRubricTestServer.RUBRIC_ONE);
        properties.add("app.review.assessment.selections[" + DevReviewFixtures.TENANT + "].version-number", () -> "1");
        properties.add("app.review.assessment.selections[" + DevReviewFixtures.OTHER_TENANT + "].rubric-id", () -> AssessmentRubricTestServer.RUBRIC_TWO);
        properties.add("app.review.assessment.selections[" + DevReviewFixtures.OTHER_TENANT + "].version-number", () -> "1");
    }

    @AfterAll
    static void stopAssessment() { ASSESSMENT.close(); }

    @LocalServerPort
    private int port;
    @Autowired
    private JdbcTemplate jdbcTemplate;
    @Autowired
    private DevReviewDataSeeder seeder;
    private final HttpClient client = HttpClient.newHttpClient();
    private final JsonMapper json = JsonMapper.builder().build();

    @Test
    void listsOnlyCurrentLearnersAssignmentsAndFiltersByType() throws Exception {
        HttpResponse<String> response = get("/assignments", DevReviewFixtures.ALICE);
        assertThat(response.statusCode()).isEqualTo(200);
        JsonNode page = json.readTree(response.body());
        assertThat(page.path("totalElements").asInt()).isEqualTo(2);
        assertThat(page.path("content").size()).isEqualTo(2);
        for (JsonNode item : page.path("content")) {
            assertThat(item.has("ownerId")).isFalse();
            assertThat(item.has("reviewerId")).isFalse();
            assertThat(item.has("tenantId")).isFalse();
        }
        JsonNode self = body(get("/assignments?type=SELF", DevReviewFixtures.ALICE));
        assertThat(self.path("totalElements").asInt()).isEqualTo(1);
        assertThat(self.path("content").get(0).path("answerId").asText())
                .isEqualTo(DevReviewFixtures.ALICE_ANSWER.toString());
        JsonNode peer = body(get("/assignments?type=PEER", DevReviewFixtures.ALICE));
        assertThat(peer.path("content").get(0).path("answerId").asText())
                .isEqualTo(DevReviewFixtures.BOB_ANSWER.toString());
    }

    @Test
    void paginatesWithStableOrderAndReturnsEmptyPageForUnassignedLearner() throws Exception {
        JsonNode first = body(get("/assignments?page=0&size=1", DevReviewFixtures.ALICE));
        JsonNode second = body(get("/assignments?page=1&size=1", DevReviewFixtures.ALICE));
        assertThat(first.path("totalPages").asInt()).isEqualTo(2);
        assertThat(first.path("content").get(0).path("assignmentId").asText())
                .isNotEqualTo(second.path("content").get(0).path("assignmentId").asText());
        JsonNode empty = body(get("/assignments", DevReviewFixtures.CHARLIE));
        assertThat(empty.path("totalElements").asInt()).isZero();
        assertThat(empty.path("content").size()).isZero();
        assertThat(body(get("/assignments?page=100", DevReviewFixtures.ALICE)).path("content").size()).isZero();
    }

    @Test
    void viewsEssayAndCodingContentWithoutIdentityOrMarkingSecrets() throws Exception {
        JsonNode self = body(get("/assignments?type=SELF", DevReviewFixtures.ALICE)).path("content").get(0);
        JsonNode essay = body(get("/assignments/" + self.path("assignmentId").asText() + "/form", DevReviewFixtures.ALICE)).path("answers").get(0);
        assertThat(essay.path("answerType").asText()).isEqualTo("ESSAY");
        assertThat(essay.path("questionContent").asText()).contains("OOP");
        assertThat(essay.path("answerContent").asText()).contains("Đóng gói");
        assertThat(essay.has("ownerId")).isFalse();
        assertThat(essay.has("reviewerId")).isFalse();
        assertThat(essay.has("tenantId")).isFalse();
        assertThat(essay.has("expectedAnswer")).isFalse();
        assertThat(essay.has("testCases")).isFalse();
        String peerId = body(get("/assignments?type=PEER", DevReviewFixtures.ALICE))
                .path("content").get(0).path("assignmentId").asText();
        JsonNode coding = body(get("/assignments/" + peerId + "/form", DevReviewFixtures.ALICE)).path("answers").get(0);
        assertThat(coding.path("answerType").asText()).isEqualTo("CODING");
        assertThat(coding.path("language").asText()).isEqualTo("java");
        assertThat(coding.path("answerContent").asText()).contains("int sum");
    }

    @Test
    void deniesAnotherReviewersAssignmentEvenWhenBothCanReviewSameAnswer() throws Exception {
        String id = firstAssignmentId(DevReviewFixtures.ALICE);
        assertThat(get("/assignments/" + id + "/form", DevReviewFixtures.BOB).statusCode()).isEqualTo(404);
        assertThat(get("/assignments/" + id + "/form", DevReviewFixtures.CHARLIE).statusCode()).isEqualTo(404);
        assertThat(get("/assignments/" + UUID.randomUUID() + "/form", DevReviewFixtures.ALICE).statusCode()).isEqualTo(404);
    }

    @Test
    void isolatesTenantsForBothListAndDetail() throws Exception {
        JsonNode other = body(get("/assignments", DevReviewFixtures.OTHER_USER));
        assertThat(other.path("totalElements").asInt()).isEqualTo(1);
        assertThat(other.path("content").get(0).path("answerId").asText())
                .isEqualTo(DevReviewFixtures.OTHER_ANSWER.toString());
        String otherId = other.path("content").get(0).path("assignmentId").asText();
        assertThat(get("/assignments/" + otherId + "/form", DevReviewFixtures.ALICE).statusCode()).isEqualTo(404);
        assertThat(get("/assignments/" + firstAssignmentId(DevReviewFixtures.ALICE) + "/form", DevReviewFixtures.OTHER_USER)
                .statusCode()).isEqualTo(404);
    }

    @Test
    void tenantScopeStillAppliesWhenReviewerIdIsTheSame() throws Exception {
        UUID foreignId = UUID.randomUUID();
        jdbcTemplate.update("""
                INSERT INTO review_assignments
                (id, is_active, created_at, updated_at, tenant_id, reviewer_id, answer_id,
                 owner_id, type, answer_type, question_title, assigned_at)
                VALUES (?, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, ?, ?, ?, ?, 'PEER', 'ESSAY', 'Foreign tenant', CURRENT_TIMESTAMP)
                """, foreignId, DevReviewFixtures.OTHER_TENANT, DevReviewFixtures.ALICE,
                DevReviewFixtures.OTHER_ANSWER, DevReviewFixtures.OTHER_USER);
        try {
            assertThat(body(get("/assignments", DevReviewFixtures.ALICE)).path("totalElements").asInt()).isEqualTo(2);
            assertThat(get("/assignments/" + foreignId + "/form", DevReviewFixtures.ALICE).statusCode()).isEqualTo(404);
        } finally {
            jdbcTemplate.update("DELETE FROM review_assignments WHERE id = ?", foreignId);
        }
    }

    @Test
    void hidesInactiveAssignments() throws Exception {
        String id = firstAssignmentId(DevReviewFixtures.ALICE);
        jdbcTemplate.update("UPDATE review_assignments SET is_active = false WHERE id = ?", UUID.fromString(id));
        try {
            assertThat(body(get("/assignments", DevReviewFixtures.ALICE)).path("totalElements").asInt()).isEqualTo(1);
            assertThat(get("/assignments/" + id + "/form", DevReviewFixtures.ALICE).statusCode()).isEqualTo(404);
        } finally {
            jdbcTemplate.update("UPDATE review_assignments SET is_active = true WHERE id = ?", UUID.fromString(id));
        }
    }

    @Test
    void validatesPaginationAndRejectsUnknownDemoUsers() throws Exception {
        for (String query : new String[]{"?page=-1", "?size=0", "?size=101"}) {
            assertThat(get("/assignments" + query, DevReviewFixtures.ALICE).statusCode()).isEqualTo(422);
        }
        assertThat(get("/assignments?type=INVALID", DevReviewFixtures.ALICE).statusCode()).isEqualTo(400);
        assertThat(get("/assignments", UUID.randomUUID()).statusCode()).isEqualTo(403);
    }

    @Test
    void seederIsIdempotentAndReadingDoesNotCreateReviews() throws Exception {
        Long before = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM review_assignments", Long.class);
        seeder.run();
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM review_assignments", Long.class)).isEqualTo(before);
        assertThat(before).isEqualTo(5);
        Long reviewsBefore = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM answer_reviews", Long.class);
        get("/assignments/" + firstAssignmentId(DevReviewFixtures.ALICE) + "/form", DevReviewFixtures.ALICE);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM answer_reviews", Long.class)).isEqualTo(reviewsBefore);
    }






    @Test
    void rejectsCrossTenantCriterionInBoundSnapshot() throws Exception {
        String id = firstAssignmentId(DevReviewFixtures.ALICE);
        JsonNode form = body(get("/assignments/" + id + "/form", DevReviewFixtures.ALICE)).path("answers").get(0).path("rubric");
        UUID criterion = UUID.fromString(form.path("criteria").get(0).path("criterionId").asText());
        jdbcTemplate.update("UPDATE review_snapshot_criteria SET tenant_id = ? WHERE id = ?", DevReviewFixtures.OTHER_TENANT, criterion);
        try {
            assertThat(get("/assignments/" + id + "/form", DevReviewFixtures.ALICE).statusCode()).isEqualTo(503);
        } finally {
            jdbcTemplate.update("UPDATE review_snapshot_criteria SET tenant_id = ? WHERE id = ?", DevReviewFixtures.TENANT, criterion);
        }
    }

    @Test
    void importsAssessmentRubricOnceAndRetainsSourceReferences() throws Exception {
        String id = firstAssignmentId(DevReviewFixtures.ALICE);
        JsonNode before = body(get("/assignments/" + id + "/form", DevReviewFixtures.ALICE)).path("answers").get(0).path("rubric");
        assertThat(before.path("canSubmit").asBoolean()).isFalse();
        assertThat(before.path("criteria").get(0).path("name").asText()).isEqualTo("Criterion from assessment A");
        assertThat(before.path("rubricVersionId").asText()).isEqualTo("42000000-0000-0000-0000-000000000001");
        assertThat(jdbcTemplate.queryForObject("SELECT source_version_number FROM review_rubric_snapshots WHERE assignment_id = ?",
                Integer.class, UUID.fromString(id))).isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject("SELECT source_criterion_id FROM review_snapshot_criteria WHERE id = ?",
                UUID.class, UUID.fromString(before.path("criteria").get(0).path("criterionId").asText())))
                .isEqualTo(UUID.fromString("43000000-0000-0000-0000-000000000001"));
        int calls = ASSESSMENT.requests;
        ASSESSMENT.status = 503;
        try {
            seeder.run();
            JsonNode after = body(get("/assignments/" + id + "/form", DevReviewFixtures.ALICE)).path("answers").get(0).path("rubric");
            assertThat(after.path("criteria")).isEqualTo(before.path("criteria"));
            assertThat(ASSESSMENT.requests).isEqualTo(calls);
        } finally { ASSESSMENT.status = 200; }
    }





    private String firstAssignmentId(UUID user) throws Exception {
        return body(get("/assignments", user)).path("content").get(0).path("assignmentId").asText();
    }
    private JsonNode body(HttpResponse<String> response) {
        assertThat(response.statusCode()).isEqualTo(200);
        return json.readTree(response.body());
    }
    private HttpResponse<String> get(String path, UUID user) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/answer-reviews" + path))
                .header("X-Dev-User", user.toString()).GET().build();
        return client.send(request, HttpResponse.BodyHandlers.ofString());
    }
}
