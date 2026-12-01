package org.example.gradingservice;

import java.net.URI;
import java.net.http.*;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.concurrent.*;
import org.example.gradingservice.helper.DevReviewFixtures;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import static org.assertj.core.api.Assertions.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@ActiveProfiles("dev")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "app.review.dev-seed.enabled=true", "app.review.dev-assignment.enabled=true",
        "spring.datasource.url=jdbc:h2:mem:auto-review-test;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop", "app.api.title=Test", "app.api.description=Test", "app.api.version=test",
        "app.api.contact.name=Test", "app.api.contact.email=test@example.invalid",
        "eureka.client.enabled=false", "spring.cloud.discovery.enabled=false",
        "logging.level.org.springframework.boot.security.autoconfigure=ERROR"
})
class AutoReviewAssignmentApiIntegrationTest {
    private static final AssessmentRubricTestServer ASSESSMENT = new AssessmentRubricTestServer();
    @DynamicPropertySource static void properties(DynamicPropertyRegistry registry) {
        registry.add("app.review.assessment.base-url", ASSESSMENT::baseUrl);
    }
    @AfterAll static void closeServer() { ASSESSMENT.close(); }
    @LocalServerPort private int port;
    @Autowired private JdbcTemplate jdbc;
    private final HttpClient http = HttpClient.newHttpClient();
    private final JsonMapper json = JsonMapper.builder().build();
    @BeforeEach void clean() {
        for (String table : List.of("answer_review_criteria", "answer_reviews", "review_snapshot_criteria", "review_rubric_snapshots",
                "review_assignments", "submission_review_answers", "submission_review_assignments", "review_rounds", "review_allocation_locks")) jdbc.update("DELETE FROM " + table);
        ASSESSMENT.status = 200; ASSESSMENT.overrideBody = null; ASSESSMENT.failOnRequest = Integer.MAX_VALUE;
    }
    @Test void assignsWholeWorksAndDisplaysThreeQuestionsToOneReviewer() throws Exception {
        JsonNode result = success(post("/assignments?type=PEER", request(), DevReviewFixtures.ALICE));
        assertThat(result.path("createdCount").asInt()).isEqualTo(2);
        assertThat(result.path("reusedCount").asInt()).isZero();
        assertThat(count("submission_review_assignments")).isEqualTo(2);
        assertThat(count("review_assignments")).isEqualTo(6);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_assignments WHERE type = 'SELF' OR reviewer_id = owner_id OR tenant_id <> ?", Long.class, DevReviewFixtures.TENANT)).isZero();
        for (JsonNode item : result.path("assignments")) {
            UUID reviewer = UUID.fromString(item.path("reviewerId").asText());
            UUID expected = item.path("submissionId").asText().equals(DevReviewFixtures.ALICE_SUBMISSION.toString()) ? DevReviewFixtures.BOB : DevReviewFixtures.ALICE;
            assertThat(reviewer).isEqualTo(expected);
            String id = item.path("assignmentId").asText();
            JsonNode detail = success(get("/assignments/" + id + "/form", reviewer));
            assertThat(detail.path("assessmentId").asText()).isEqualTo(DevReviewFixtures.ASSESSMENT.toString());
            assertThat(detail.path("submissionId")).isEqualTo(item.path("submissionId"));
            assertThat(detail.path("answers").size()).isEqualTo(3);
            assertThat(detail.has("tenantId")).isFalse();
            Set<String> expectedAnswers = new HashSet<>();
            for (JsonNode answer : item.path("answers")) expectedAnswers.add(answer.path("answerId").asText());
            int order = 1;
            for (JsonNode answer : detail.path("answers")) {
                assertThat(answer.path("questionOrder").asInt()).isEqualTo(order++);
                assertThat(answer.path("questionContent").isString()).isTrue();
                assertThat(answer.path("answerContent").isString()).isTrue();
                assertThat(answer.path("reviewable").asBoolean()).isTrue();
                assertThat(expectedAnswers).contains(answer.path("answerId").asText());
            }
            JsonNode page = success(get("/assignments", reviewer));
            assertThat(page.path("totalElements").asInt()).isEqualTo(1);
            assertThat(page.path("content").get(0).path("assignmentId").asText()).isEqualTo(id);
            assertThat(page.path("content").get(0).path("answerCount").asInt()).isEqualTo(3);
            assertThat(post("/assignments/" + id + "/reviews/batch", batch(id, reviewer), reviewer).statusCode()).isEqualTo(201);
            JsonNode saved = success(get("/assignments/" + id + "/reviews", reviewer));
            assertThat(saved.size()).isEqualTo(3);
            for (JsonNode review : saved) assertThat(review.path("totalScore").asDouble()).isEqualTo(9);
            for (JsonNode form : success(get("/assignments/" + id + "/form", reviewer)).path("answers")) assertThat(form.path("rubric").path("canSubmit").asBoolean()).isFalse();
        }
        assertThat(count("answer_reviews")).isEqualTo(6);
    }
    @Test void repeatKeepsIdsAndSnapshotsAndDoesNotCallAssessmentAgain() throws Exception {
        String request = request();
        JsonNode first = success(post("/assignments?type=PEER", request, DevReviewFixtures.ALICE));
        int calls = ASSESSMENT.requests;
        ASSESSMENT.status = 503;
        JsonNode retry = success(post("/assignments?type=PEER", request, DevReviewFixtures.ALICE));
        assertThat(retry.path("createdCount").asInt()).isZero();
        assertThat(retry.path("reusedCount").asInt()).isEqualTo(2);
        assertThat(retry.path("assignments")).isEqualTo(first.path("assignments"));
        assertThat(count("review_snapshot_criteria")).isEqualTo(18);
        assertThat(ASSESSMENT.requests).isEqualTo(calls);
    }
    @Test void concurrentRequestsDoNotDuplicateSubmittedWorksOrAnswers() throws Exception {
        String request = request();
        try (ExecutorService pool = Executors.newFixedThreadPool(2)) {
            Future<HttpResponse<String>> one = pool.submit(() -> post("/assignments?type=PEER", request, DevReviewFixtures.ALICE));
            Future<HttpResponse<String>> two = pool.submit(() -> post("/assignments?type=PEER", request, DevReviewFixtures.ALICE));
            JsonNode first = success(one.get(30, TimeUnit.SECONDS));
            JsonNode second = success(two.get(30, TimeUnit.SECONDS));
            assertThat(first.path("createdCount").asInt() + second.path("createdCount").asInt()).isEqualTo(2);
            assertThat(first.path("assignments")).isEqualTo(second.path("assignments"));
        }
        assertThat(count("submission_review_assignments")).isEqualTo(2);
        assertThat(count("submission_review_answers")).isEqualTo(6);
        assertThat(count("review_assignments")).isEqualTo(6);
        assertThat(count("review_rubric_snapshots")).isEqualTo(6);
    }
    @Test void importFailureRollsBackParentsAnswersAndSnapshots() throws Exception {
        ASSESSMENT.failOnRequest = ASSESSMENT.requests + 2;
        assertThat(post("/assignments?type=PEER", request(), DevReviewFixtures.ALICE).statusCode()).isEqualTo(503);
        for (String table : List.of("submission_review_assignments", "submission_review_answers", "review_assignments", "review_rubric_snapshots", "review_snapshot_criteria")) assertThat(count(table)).isZero();
    }
    @Test void refusesManagerBypassManualSelectionAndMissingAssessment() throws Exception {
        int calls = ASSESSMENT.requests;
        assertThat(post("/assignments?type=PEER", request(), DevReviewFixtures.BOB).statusCode()).isEqualTo(403);
        assertThat(post("/assignments?type=PEER", request(), DevReviewFixtures.OTHER_USER).statusCode()).isEqualTo(403);
        assertThat(post("/assignments?type=PEER", request().replaceFirst("\\{", "{\"reviewerId\":\"" + DevReviewFixtures.BOB + "\","), DevReviewFixtures.ALICE).statusCode()).isEqualTo(400);
        assertThat(post("/assignments?type=PEER", "{\"rubricId\":\"" + AssessmentRubricTestServer.RUBRIC_ONE + "\",\"versionNumber\":1}", DevReviewFixtures.ALICE).statusCode()).isEqualTo(400);
        assertThat(ASSESSMENT.requests).isEqualTo(calls);
        assertThat(count("submission_review_assignments")).isZero();
    }
    @Test void refusesRubricChangesOnExistingAssignments() throws Exception {
        success(post("/assignments?type=PEER", request(), DevReviewFixtures.ALICE));
        String changed = request().replace(AssessmentRubricTestServer.RUBRIC_ONE, AssessmentRubricTestServer.RUBRIC_TWO);
        assertThat(post("/assignments?type=PEER", changed, DevReviewFixtures.ALICE).statusCode()).isEqualTo(409);
        assertThat(count("review_assignments")).isEqualTo(6);
    }
    @Test void validatesDeadlineAssessmentAndExistingPeerPlan() throws Exception {
        String past = json.writeValueAsString(Map.of("assessmentId", DevReviewFixtures.ASSESSMENT.toString(), "rubricId", AssessmentRubricTestServer.RUBRIC_ONE, "versionNumber", 1, "dueAt", Instant.now().minusSeconds(60).toString()));
        assertThat(post("/assignments?type=PEER", past, DevReviewFixtures.ALICE).statusCode()).isEqualTo(422);
        assertThat(post("/assignments?type=PEER", request().replace(DevReviewFixtures.ASSESSMENT.toString(), UUID.randomUUID().toString()), DevReviewFixtures.ALICE).statusCode()).isEqualTo(422);
        success(post("/assignments?type=PEER", request(), DevReviewFixtures.ALICE));
        jdbc.update("UPDATE submission_review_assignments SET reviewer_id = ? WHERE submission_id = ?", DevReviewFixtures.CHARLIE, DevReviewFixtures.ALICE_SUBMISSION);
        assertThat(post("/assignments?type=PEER", request(), DevReviewFixtures.ALICE).statusCode()).isEqualTo(409);
        assertThat(count("submission_review_assignments")).isEqualTo(2);
    }
    @Test void scopesAllDetailRubricAndSubmitEndpointsAndRejectsForeignAnswer() throws Exception {
        JsonNode item = first();
        String id = item.path("assignmentId").asText();
        UUID reviewer = UUID.fromString(item.path("reviewerId").asText());
        for (UUID wrong : List.of(DevReviewFixtures.ALICE, DevReviewFixtures.CHARLIE, DevReviewFixtures.OTHER_USER)) {
            assertThat(get("/assignments/" + id + "/form", wrong).statusCode()).isEqualTo(404);
            assertThat(get("/assignments/" + id + "/form", wrong).statusCode()).isEqualTo(404);
            assertThat(get("/assignments/" + id + "/reviews", wrong).statusCode()).isEqualTo(404);
            assertThat(post("/assignments/" + id + "/reviews/batch", batch(id, reviewer), wrong).statusCode()).isEqualTo(404);
        }
        JsonNode form = success(get("/assignments/" + id + "/form", reviewer)).path("answers").get(0);
        String foreign = batch(id, reviewer).replace(form.path("answerId").asText(), DevReviewFixtures.BOB_ANSWER.toString());
        assertThat(post("/assignments/" + id + "/reviews/batch", foreign, reviewer).statusCode()).isEqualTo(422);
        assertThat(count("answer_reviews")).isZero();
    }
    @Test void invalidSecondAnswerRollsBackEntireBatchAndMissingOrDuplicateAnswersAreRejected() throws Exception {
        JsonNode item = first();
        String id = item.path("assignmentId").asText();
        UUID reviewer = UUID.fromString(item.path("reviewerId").asText());
        JsonNode forms = success(get("/assignments/" + id + "/form", reviewer)).path("answers");
        String a = single(forms.get(0));
        String b = single(forms.get(1)).replace("\"score\":3", "\"score\":4");
        String c = single(forms.get(2));
        assertThat(post("/assignments/" + id + "/reviews/batch", "{\"answers\":[" + a + "," + b + "," + c + "]}", reviewer).statusCode()).isEqualTo(422);
        assertThat(count("answer_reviews")).isZero();
        assertThat(count("answer_review_criteria")).isZero();
        assertThat(post("/assignments/" + id + "/reviews/batch", "{\"answers\":[" + a + "]}", reviewer).statusCode()).isEqualTo(422);
        assertThat(post("/assignments/" + id + "/reviews/batch", "{\"answers\":[" + a + "," + a + "," + c + "]}", reviewer).statusCode()).isEqualTo(422);
    }
    @Test void batchRetryIsIdempotentAndSubmittedAnswersCannotBeChanged() throws Exception {
        JsonNode item = first();
        String id = item.path("assignmentId").asText();
        UUID reviewer = UUID.fromString(item.path("reviewerId").asText());
        String body = batch(id, reviewer);
        HttpResponse<String> saved = post("/assignments/" + id + "/reviews/batch", body, reviewer);
        assertThat(saved.statusCode()).isEqualTo(201);
        HttpResponse<String> retry = post("/assignments/" + id + "/reviews/batch", body, reviewer);
        assertThat(retry.statusCode()).isEqualTo(201);
        JsonNode first = json.readTree(saved.body());
        JsonNode again = json.readTree(retry.body());
        assertThat(again.size()).isEqualTo(first.size());
        for (int index = 0; index < first.size(); index++) {
            assertThat(again.get(index).path("id")).isEqualTo(first.get(index).path("id"));
            assertThat(again.get(index).path("submittedAt")).isEqualTo(first.get(index).path("submittedAt"));
            assertThat(again.get(index).path("totalScore").asDouble()).isEqualTo(first.get(index).path("totalScore").asDouble());
        }
        assertThat(post("/assignments/" + id + "/reviews/batch", batch(id, reviewer), reviewer).statusCode()).isEqualTo(409);
        assertThat(post("/assignments/" + id + "/reviews/batch", body.replace("\"score\":3", "\"score\":2"), reviewer).statusCode()).isEqualTo(409);
        assertThat(count("answer_reviews")).isEqualTo(3);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_outbox_events WHERE aggregate_id = ? AND event_type = 'SUBMISSION_REVIEW_SUBMITTED'", Long.class, UUID.fromString(id))).isEqualTo(1);
    }
    @Test void deactivatedParentCannotBeBypassedThroughChildOrLegacySubmit() throws Exception {
        JsonNode item = first();
        String id = item.path("assignmentId").asText();
        UUID reviewer = UUID.fromString(item.path("reviewerId").asText());
        JsonNode form = success(get("/assignments/" + id + "/form", reviewer)).path("answers").get(0);
        String request = single(form);
        String child = jdbc.queryForObject("SELECT id FROM review_assignments WHERE submission_assignment_id = ? AND answer_id = ?",
                UUID.class, UUID.fromString(id), UUID.fromString(form.path("answerId").asText())).toString();
        jdbc.update("UPDATE submission_review_assignments SET is_active = false WHERE id = ?", UUID.fromString(id));
        assertThat(get("/assignments/" + id + "/form", reviewer).statusCode()).isEqualTo(200);
        assertThat(get("/assignments/" + child + "/form", reviewer).statusCode()).isEqualTo(404);
        assertThat(get("/assignments/" + child + "/form", reviewer).statusCode()).isEqualTo(404);
        assertThat(post("/assignments/" + child + "/reviews/batch", "{\"answers\":[" + request + "]}", reviewer).statusCode()).isEqualTo(404);
        assertThat(post("/assignments/" + id + "/reviews/batch", "{\"answers\":[" + request + "]}", reviewer).statusCode()).isEqualTo(404);
    }
    @Test void changedSubmittedContentIsNotSilentlyOverwritten() throws Exception {
        first();
        jdbc.update("UPDATE submission_review_answers SET answer_content = 'changed' WHERE answer_id = ?", DevReviewFixtures.ALICE_ANSWER);
        assertThat(post("/assignments?type=PEER", request(), DevReviewFixtures.ALICE).statusCode()).isEqualTo(409);
        assertThat(count("submission_review_assignments")).isEqualTo(2);
    }
    @Test void legacyAndSubmissionAssignmentsShareOnePaginatedListWithoutListingChildren() throws Exception {
        JsonNode item = first();
        UUID reviewer = UUID.fromString(item.path("reviewerId").asText());
        UUID legacyId = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO review_assignments (id, is_active, created_at, updated_at, tenant_id, reviewer_id,
                answer_id, owner_id, type, answer_type, question_title, assigned_at)
                VALUES (?, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, ?, ?, ?, ?, 'SELF', 'ESSAY', 'Legacy', CURRENT_TIMESTAMP)
                """, legacyId, DevReviewFixtures.TENANT, reviewer, DevReviewFixtures.BOB_ANSWER_TWO, reviewer);
        JsonNode page = success(get("/assignments?size=1", reviewer));
        JsonNode next = success(get("/assignments?size=1&page=1", reviewer));
        assertThat(page.path("totalElements").asInt()).isEqualTo(2);
        assertThat(page.path("totalPages").asInt()).isEqualTo(2);
        assertThat(next.path("content").size()).isEqualTo(1);
        assertThat(page.path("content").get(0).path("assignmentId")).isNotEqualTo(next.path("content").get(0).path("assignmentId"));
        assertThat(success(get("/assignments?type=PEER", reviewer)).path("totalElements").asInt()).isEqualTo(1);
    }
    @Test void closedWindowRejectsNewScoresButAllowsAnIdenticalBatchRetry() throws Exception {
        JsonNode item = first();
        String id = item.path("assignmentId").asText();
        UUID reviewer = UUID.fromString(item.path("reviewerId").asText());
        String request = batch(id, reviewer);
        assertThat(post("/assignments/" + id + "/reviews/batch", request, reviewer).statusCode()).isEqualTo(201);
        OffsetDateTime past = OffsetDateTime.now().minusMinutes(1);
        jdbc.update("UPDATE submission_review_assignments SET due_at = ? WHERE id = ?", past, UUID.fromString(id));
        jdbc.update("UPDATE review_assignments SET due_at = ? WHERE submission_assignment_id = ?", past, UUID.fromString(id));
        assertThat(post("/assignments/" + id + "/reviews/batch", request, reviewer).statusCode()).isEqualTo(201);
        // Bài của chủ bài còn lại chưa được chấm: đóng cửa sổ trước lần gửi đầu tiên.
        JsonNode all = success(post("/assignments?type=PEER", request(), DevReviewFixtures.ALICE));
        JsonNode other = all.path("assignments").get(1);
        String otherId = other.path("assignmentId").asText();
        UUID otherReviewer = UUID.fromString(other.path("reviewerId").asText());
        String otherRequest = batch(otherId, otherReviewer);
        jdbc.update("UPDATE submission_review_assignments SET due_at = ? WHERE id = ?", past, UUID.fromString(otherId));
        jdbc.update("UPDATE review_assignments SET due_at = ? WHERE submission_assignment_id = ?", past, UUID.fromString(otherId));
        assertThat(post("/assignments/" + otherId + "/reviews/batch", otherRequest, otherReviewer).statusCode()).isEqualTo(422);
        assertThat(count("answer_reviews")).isEqualTo(3);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_outbox_events WHERE aggregate_id = ? AND event_type = 'SUBMISSION_REVIEW_SUBMITTED'", Long.class, UUID.fromString(id))).isEqualTo(1);
    }

    private JsonNode first() throws Exception { return success(post("/assignments?type=PEER", request(), DevReviewFixtures.ALICE)).path("assignments").get(0); }
    private String request() { return json.writeValueAsString(Map.of("assessmentId", DevReviewFixtures.ASSESSMENT.toString(), "rubricId", AssessmentRubricTestServer.RUBRIC_ONE, "versionNumber", 1)); }
    private String batch(String id, UUID reviewer) throws Exception {
        List<String> requests = new ArrayList<>();
        for (JsonNode form : success(get("/assignments/" + id + "/form", reviewer)).path("answers")) requests.add(single(form));
        return "{\"answers\":[" + String.join(",", requests) + "]}";
    }
    private String single(JsonNode answer) {
        JsonNode form = answer.path("rubric");
        List<Map<String, Object>> criteria = new ArrayList<>();
        for (JsonNode criterion : form.path("criteria")) criteria.add(Map.of("criterionId", criterion.path("criterionId").asText(), "score", 3, "comment", "Reasoned review feedback"));
        return json.writeValueAsString(Map.of("requestId", UUID.randomUUID().toString(), "answerId", form.path("answerId").asText(), "type", "PEER", "criteria", criteria));
    }
    private long count(String table) { return jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Long.class); }
    private JsonNode success(HttpResponse<String> response) { assertThat(response.statusCode()).withFailMessage(response.body()).isEqualTo(200); return json.readTree(response.body()); }
    private HttpResponse<String> post(String path, String body, UUID user) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/answer-reviews" + path)).header("X-Dev-User", user.toString()).header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
    }
    private HttpResponse<String> get(String path, UUID user) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/answer-reviews" + path)).header("X-Dev-User", user.toString()).GET().build(), HttpResponse.BodyHandlers.ofString());
    }
}
