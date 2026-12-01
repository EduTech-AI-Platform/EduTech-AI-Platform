package org.example.gradingservice;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.example.gradingservice.helper.DevReviewFixtures;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import static org.assertj.core.api.Assertions.assertThat;

@ActiveProfiles("dev")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "app.review.dev-seed.enabled=true", "app.review.dev-assignment.enabled=true",
    "spring.datasource.url=jdbc:h2:mem:assignment-management;DB_CLOSE_DELAY=-1",
    "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop", "app.api.title=Test", "app.api.description=Test", "app.api.version=test",
    "app.api.contact.name=Test", "app.api.contact.email=test@example.invalid", "eureka.client.enabled=false", "spring.cloud.discovery.enabled=false"
})
class ReviewAssignmentManagementApiTest {
    private static final AssessmentRubricTestServer ASSESSMENT = new AssessmentRubricTestServer();
    @DynamicPropertySource static void properties(DynamicPropertyRegistry registry) { registry.add("app.review.assessment.base-url", ASSESSMENT::baseUrl); }
    @AfterAll static void close() { ASSESSMENT.close(); }
    @LocalServerPort private int port;
    @Autowired private JdbcTemplate jdbc;
    private final HttpClient http = HttpClient.newHttpClient();
    private final JsonMapper json = JsonMapper.builder().build();

    @BeforeEach void clean() {
        for (String table : List.of("review_audit_entries", "review_outbox_events", "answer_review_criteria", "answer_reviews", "review_snapshot_criteria", "review_rubric_snapshots", "review_assignments", "submission_review_answers", "submission_review_assignments", "review_rounds", "review_allocation_locks")) jdbc.update("DELETE FROM " + table);
        ASSESSMENT.status = 200; ASSESSMENT.overrideBody = null; ASSESSMENT.failOnRequest = Integer.MAX_VALUE;
    }
    @Test void updatesAllDeadlinesWithoutReplacingSnapshotsAndSupportsRepeatedChanges() throws Exception {
        JsonNode item = allocate(); String id = item.path("assignmentId").asText();
        List<UUID> snapshots = jdbc.queryForList("SELECT id FROM review_rubric_snapshots ORDER BY id", UUID.class);
        String first = Instant.now().plusSeconds(7200).toString();
        HttpResponse<String> updated = patch(id, update(0, first), DevReviewFixtures.ALICE);
        assertThat(updated.statusCode()).withFailMessage(updated.body()).isEqualTo(200);
        assertThat(json.readTree(updated.body()).path("managementVersion").asLong()).isEqualTo(1);
        String correlation = updated.headers().firstValue("X-Correlation-ID").orElseThrow();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_audit_entries WHERE aggregate_id = ? AND correlation_id = ? AND actor_id = ? AND change_key = '1'", Long.class, UUID.fromString(id), correlation, DevReviewFixtures.ALICE)).isEqualTo(1);
        assertThat(patch(id, update(0, first), DevReviewFixtures.ALICE).statusCode()).isEqualTo(200); // lost response retry
        assertThat(patch(id, update(1, null), DevReviewFixtures.ALICE).statusCode()).isEqualTo(200);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_assignments WHERE submission_assignment_id = ? AND due_at IS NULL", Long.class, UUID.fromString(id))).isEqualTo(3);
        assertThat(jdbc.queryForList("SELECT id FROM review_rubric_snapshots ORDER BY id", UUID.class)).isEqualTo(snapshots);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_audit_entries WHERE aggregate_id = ? AND action = 'REVIEW_ASSIGNMENT_UPDATED'", Long.class, UUID.fromString(id))).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_outbox_events WHERE aggregate_id = ? AND event_type = 'REVIEW_ASSIGNMENT_UPDATED'", Long.class, UUID.fromString(id))).isEqualTo(2);
        String before = jdbc.queryForObject("SELECT before_state FROM review_audit_entries WHERE aggregate_id = ? AND action = 'REVIEW_ASSIGNMENT_UPDATED' AND change_key = '2'", String.class, UUID.fromString(id));
        assertThat(json.readTree(before).path("dueAt").asText()).isEqualTo(first);
        assertThat(send("GET", "/assignments/" + id + "/management", null, DevReviewFixtures.ALICE).statusCode()).isEqualTo(200);
        assertThat(json.readTree(send("GET", "/assignments/" + id + "/form", null, UUID.fromString(item.path("reviewerId").asText())).body()).path("answers").size()).isEqualTo(3);
    }
    @Test void rejectsStaleInvalidAndForbiddenFieldUpdates() throws Exception {
        String id = allocate().path("assignmentId").asText();
        String next = Instant.now().plusSeconds(7200).toString();
        assertThat(patch(id, update(0, next), DevReviewFixtures.ALICE).statusCode()).isEqualTo(200);
        assertThat(patch(id, update(0, Instant.now().plusSeconds(8000).toString()), DevReviewFixtures.ALICE).statusCode()).isEqualTo(409);
        assertThat(patch(id, update(1, Instant.now().minusSeconds(5).toString()), DevReviewFixtures.ALICE).statusCode()).isEqualTo(422);
        assertThat(patch(id, "{\"expectedVersion\":1}", DevReviewFixtures.ALICE).statusCode()).isEqualTo(422);
        assertThat(patch(id, "{\"expectedVersion\":1,\"dueAt\":null,\"reviewerId\":\"" + DevReviewFixtures.BOB + "\"}", DevReviewFixtures.ALICE).statusCode()).isEqualTo(400);
        assertThat(patch(id, "{\"expectedVersion\":1,\"dueAt\":\"bad-date\"}", DevReviewFixtures.ALICE).statusCode()).isEqualTo(400);
        assertThat(patch(id, update(1, null), DevReviewFixtures.BOB).statusCode()).isEqualTo(403);
        assertThat(patch(UUID.randomUUID().toString(), update(0, next), DevReviewFixtures.ALICE).statusCode()).isEqualTo(404);
        jdbc.update("UPDATE submission_review_assignments SET tenant_id = 2 WHERE id = ?", UUID.fromString(id));
        assertThat(patch(id, update(1, null), DevReviewFixtures.ALICE).statusCode()).isEqualTo(404);
    }
    @Test void cancelsEntireRoundKeepsHistoryBlocksOldSubmissionAndAllowsNewRound() throws Exception {
        JsonNode item = allocate(); String id = item.path("assignmentId").asText(); UUID reviewer = UUID.fromString(item.path("reviewerId").asText());
        String body = batch(id, reviewer);
        assertThat(cancel(id, 1).statusCode()).isEqualTo(409);
        assertThat(cancel(id, 0).statusCode()).isEqualTo(204);
        assertThat(cancel(id, 0).statusCode()).isEqualTo(204);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_assignments WHERE submission_assignment_id = ? AND is_active = false", Long.class, UUID.fromString(id))).isEqualTo(3);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_rubric_snapshots", Long.class)).isEqualTo(6);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_audit_entries WHERE aggregate_id = ? AND action = 'REVIEW_ROUND_CANCELLED'", Long.class, roundId(id))).isEqualTo(1);
        assertThat(json.readTree(send("GET", "/assignments", null, reviewer).body()).path("content").get(0).path("progress").path("status").asText()).isEqualTo("CANCELLED");
        assertThat(send("GET", "/assignments/" + id + "/form", null, reviewer).statusCode()).isEqualTo(200);
        assertThat(send("POST", "/assignments/" + id + "/reviews/batch", body, reviewer).statusCode()).isEqualTo(409);
        assertThat(send("POST", "/assignments?type=PEER", allocationRequest(), DevReviewFixtures.ALICE).statusCode()).isEqualTo(200);
        assertThat(patch(id, update(1, null), DevReviewFixtures.ALICE).statusCode()).isEqualTo(409);
        assertThat(json.readTree(send("GET", "/assignments/" + id + "/management", null, DevReviewFixtures.ALICE).body()).path("status").asText()).isEqualTo("CANCELLED");
    }
    @Test void cancellationPreservesCompletedScoresAndDoesNotCancelSelf() throws Exception {
        JsonNode item = allocate(); String id = item.path("assignmentId").asText(); UUID reviewer = UUID.fromString(item.path("reviewerId").asText());
        assertThat(send("POST", "/assignments/" + id + "/reviews/batch", batch(id, reviewer), reviewer).statusCode()).isEqualTo(201);
        assertThat(item.has("roundId")).isFalse();
        String scored = send("GET", "/assignments/" + id + "/reviews", null, reviewer).body();
        UUID otherRound = UUID.randomUUID();
        String another = allocationRequest().replace("{", "{\"roundId\":\"" + otherRound + "\",");
        assertThat(send("POST", "/assignments?type=PEER", another, DevReviewFixtures.ALICE).statusCode()).isEqualTo(400); // no multiple configurations per assessment/type
        assertThat(send("POST", "/assignments?type=SELF", allocationRequest(), DevReviewFixtures.ALICE).statusCode()).isEqualTo(200);
        JsonNode selfConfiguration = json.readTree(send("GET", "/assessments/" + DevReviewFixtures.ASSESSMENT + "/review-configuration?type=SELF", null, DevReviewFixtures.ALICE).body());
        assertThat(selfConfiguration.has("roundId")).isFalse();
        assertThat(selfConfiguration.path("active").asBoolean()).isTrue();
        assertThat(patch(id, update(0, null), DevReviewFixtures.ALICE).statusCode()).isEqualTo(409);
        assertThat(cancel(id, 0).statusCode()).isEqualTo(204);
        assertThat(cancel(id, 0).statusCode()).isEqualTo(204);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM submission_review_assignments WHERE is_active = false", Long.class)).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM submission_review_assignments WHERE is_active = true", Long.class)).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM answer_reviews", Long.class)).isEqualTo(3);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_rubric_snapshots", Long.class)).isEqualTo(12);
        HttpResponse<String> history = send("GET", "/assignments/" + id + "/reviews", null, reviewer);
        assertThat(history.statusCode()).isEqualTo(200);
        assertThat(json.readTree(history.body())).isEqualTo(json.readTree(scored));
        JsonNode form = json.readTree(send("GET", "/assignments/" + id + "/form", null, reviewer).body());
        assertThat(form.path("progress").path("reviewedAnswers").asInt()).isEqualTo(3);
        assertThat(form.path("progress").path("status").asText()).isEqualTo("CANCELLED");
        for (JsonNode answer : form.path("answers")) assertThat(answer.path("rubric").path("canSubmit").asBoolean()).isFalse();
        assertThat(send("GET", "/assignments/" + id + "/reviews", null, reviewer.equals(DevReviewFixtures.ALICE) ? DevReviewFixtures.BOB : DevReviewFixtures.ALICE).statusCode()).isEqualTo(404);
    }
    @Test void preservesPartialReviewsAndChecksRoundScopeAndVersion() throws Exception {
        JsonNode item = allocate(); String id = item.path("assignmentId").asText(); UUID reviewer = UUID.fromString(item.path("reviewerId").asText());
        UUID child = jdbc.queryForList("SELECT id FROM review_assignments WHERE submission_assignment_id = ? ORDER BY id", UUID.class, UUID.fromString(id)).get(0);
        jdbc.update("""
          INSERT INTO answer_reviews (id,is_active,created_at,updated_at,assignment_id,tenant_id,answer_id,reviewer_id,reviewee_id,type,request_id,rubric_version_id,rubric_snapshot_id,submitted_at)
          SELECT ?,true,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,a.id,a.tenant_id,a.answer_id,a.reviewer_id,a.owner_id,a.type,?,s.rubric_version_id,s.id,CURRENT_TIMESTAMP
          FROM review_assignments a JOIN review_rubric_snapshots s ON s.assignment_id=a.id WHERE a.id=?
          """, UUID.randomUUID(), UUID.randomUUID(), child);
        String roundPath = "/assessments/" + DevReviewFixtures.ASSESSMENT;
        assertThat(send("DELETE", roundPath + "/assignments?type=PEER&expectedVersion=0", null, DevReviewFixtures.BOB).statusCode()).isEqualTo(403);
        assertThat(send("DELETE", "/assessments/" + UUID.randomUUID() + "/assignments?type=PEER&expectedVersion=0", null, DevReviewFixtures.ALICE).statusCode()).isEqualTo(404);
        assertThat(cancel(id, 2).statusCode()).isEqualTo(409);
        assertThat(cancel(id, 0).statusCode()).isEqualTo(204);
        JsonNode management = json.readTree(send("GET", roundPath + "/review-configuration?type=PEER", null, DevReviewFixtures.ALICE).body());
        assertThat(management.path("reviewedAnswers").asInt()).isEqualTo(1);
        assertThat(management.path("assignmentCount").asInt()).isEqualTo(2);
        assertThat(management.path("active").asBoolean()).isFalse();
        assertThat(json.readTree(send("GET", "/assignments/" + id + "/reviews", null, reviewer).body()).size()).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM answer_reviews WHERE is_active = true", Long.class)).isEqualTo(1);
        jdbc.update("UPDATE review_rounds SET tenant_id=2 WHERE id=?", roundId(id));
        assertThat(send("GET", roundPath + "/review-configuration?type=PEER", null, DevReviewFixtures.ALICE).statusCode()).isEqualTo(404);
    }

    @Test void anonymousHistoryKeepsAliasesAfterCancellation() throws Exception {
        String request = allocationRequest().replace("{", "{\"anonymous\":true,");
        JsonNode item = json.readTree(send("POST", "/assignments?type=PEER", request, DevReviewFixtures.ALICE).body()).path("assignments").get(0);
        String id = item.path("assignmentId").asText(); UUID reviewer = UUID.fromString(item.path("reviewerId").asText());
        JsonNode before = json.readTree(send("GET", "/assignments/" + id + "/form", null, reviewer).body());
        assertThat(send("POST", "/assignments/" + id + "/reviews/batch", batch(id, reviewer), reviewer).statusCode()).isEqualTo(201);
        assertThat(cancel(id, 0).statusCode()).isEqualTo(204);
        JsonNode after = json.readTree(send("GET", "/assignments/" + id + "/form", null, reviewer).body());
        assertThat(after.path("submissionId").isNull()).isTrue();
        for (int index = 0; index < 3; index++) assertThat(after.path("answers").get(index).path("answerId")).isEqualTo(before.path("answers").get(index).path("answerId"));
        JsonNode saved = json.readTree(send("GET", "/assignments/" + id + "/reviews", null, reviewer).body());
        for (JsonNode answer : saved) assertThat(answer.hasNonNull("reviewerId")).isFalse();
        assertThat(after.path("versionNumber").asInt()).isEqualTo(1);
        assertThat(after.path("reviewRequestIds").size()).isEqualTo(3);
        for (JsonNode review : saved) assertThat(after.path("reviewRequestIds").path(review.path("answerId").asText()).asText()).isNotBlank();

    }

    @Test void refusesInvalidRoundMembershipWithoutCancellingOtherTypes() throws Exception {
        String id = allocate().path("assignmentId").asText();
        jdbc.update("UPDATE submission_review_assignments SET type='SELF' WHERE id=?", UUID.fromString(id));
        assertThat(cancel(id, 0).statusCode()).isEqualTo(503);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM submission_review_assignments WHERE is_active = true", Long.class)).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_assignments WHERE is_active = true", Long.class)).isEqualTo(6);
        assertThat(jdbc.queryForObject("SELECT active FROM review_rounds WHERE id=?", Boolean.class, roundId(id))).isTrue();
    }

    @Test void auditOutboxFailureRollsBackParentAndChildrenForBothActions() throws Exception {
        String id = allocate().path("assignmentId").asText();
        jdbc.execute("ALTER TABLE review_outbox_events ADD CONSTRAINT block_management CHECK (event_type = 'REVIEW_ASSIGNED')");
        try {
            assertThat(patch(id, update(0, Instant.now().plusSeconds(7200).toString()), DevReviewFixtures.ALICE).statusCode()).isEqualTo(409);
            assertThat(cancel(id, 0).statusCode()).isEqualTo(409);
            assertThat(jdbc.queryForObject("SELECT management_version FROM submission_review_assignments WHERE id = ?", Long.class, UUID.fromString(id))).isZero();
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_assignments WHERE submission_assignment_id = ? AND is_active = true AND due_at IS NULL", Long.class, UUID.fromString(id))).isEqualTo(3);
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_audit_entries", Long.class)).isEqualTo(2);
        } finally { jdbc.execute("ALTER TABLE review_outbox_events DROP CONSTRAINT block_management"); }
    }
    @Test void concurrentCancelPreservesOnlyResultsCommittedBeforeCancellation() throws Exception {
        JsonNode item = allocate(); String id = item.path("assignmentId").asText(); UUID reviewer = UUID.fromString(item.path("reviewerId").asText()); String body = batch(id, reviewer);
        try (ExecutorService pool = Executors.newFixedThreadPool(2)) {
            Future<HttpResponse<String>> deletion = pool.submit(() -> cancel(id, 0));
            Future<HttpResponse<String>> submission = pool.submit(() -> send("POST", "/assignments/" + id + "/reviews/batch", body, reviewer));
            int deleted = deletion.get(20, TimeUnit.SECONDS).statusCode();
            int submitted = submission.get(20, TimeUnit.SECONDS).statusCode();
            assertThat(deleted == 204 && (submitted == 409 || submitted == 201)).isTrue();
            boolean active = jdbc.queryForObject("SELECT is_active FROM submission_review_assignments WHERE id = ?", Boolean.class, UUID.fromString(id));
            assertThat(active).isFalse();
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM answer_reviews", Long.class)).isEqualTo(submitted == 201 ? 3L : 0L);
        }
    }
    @Test void concurrentUpdatesUseManagementVersionAndDoNotOverwriteEachOther() throws Exception {
        String id = allocate().path("assignmentId").asText();
        String first = update(0, Instant.now().plusSeconds(9000).toString());
        String second = update(0, Instant.now().plusSeconds(10000).toString());
        try (ExecutorService pool = Executors.newFixedThreadPool(2)) {
            Future<HttpResponse<String>> one = pool.submit(() -> patch(id, first, DevReviewFixtures.ALICE));
            Future<HttpResponse<String>> two = pool.submit(() -> patch(id, second, DevReviewFixtures.ALICE));
            assertThat(List.of(one.get(20, TimeUnit.SECONDS).statusCode(), two.get(20, TimeUnit.SECONDS).statusCode()))
                    .containsExactlyInAnyOrder(200, 409);
        }
        assertThat(jdbc.queryForObject("SELECT management_version FROM submission_review_assignments WHERE id = ?", Long.class, UUID.fromString(id))).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_audit_entries WHERE aggregate_id=? AND action='REVIEW_ASSIGNMENT_UPDATED'", Long.class, UUID.fromString(id))).isEqualTo(1);
    }

    @Test void commonDeadlineUpdatesWholeTypeRetriesAndKeepsSelfAndSnapshots() throws Exception {
        String id = allocate().path("assignmentId").asText();
        assertThat(send("POST", "/assignments?type=SELF", allocationRequest(), DevReviewFixtures.ALICE).statusCode()).isEqualTo(200);
        List<UUID> snapshots = jdbc.queryForList("SELECT id FROM review_rubric_snapshots ORDER BY id", UUID.class);
        String next = Instant.now().plusSeconds(10000).toString();
        HttpResponse<String> changed = commonPatch(update(0, next), DevReviewFixtures.ALICE);
        assertThat(changed.statusCode()).withFailMessage(changed.body()).isEqualTo(200);
        assertThat(json.readTree(changed.body()).path("managementVersion").asLong()).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM submission_review_assignments WHERE type='PEER' AND due_at IS NOT NULL AND management_version=1", Long.class)).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_assignments WHERE type='PEER' AND due_at IS NOT NULL", Long.class)).isEqualTo(6);
        assertThat(jdbc.queryForObject("SELECT COUNT(DISTINCT due_at) FROM review_assignments WHERE type='PEER'", Long.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM submission_review_assignments WHERE type='SELF' AND due_at IS NULL AND management_version=0", Long.class)).isEqualTo(2);
        assertThat(commonPatch(update(0, next), DevReviewFixtures.ALICE).statusCode()).isEqualTo(200);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_audit_entries WHERE action='REVIEW_CONFIGURATION_DEADLINE_UPDATED'", Long.class)).isEqualTo(1);
        String correlation = changed.headers().firstValue("X-Correlation-ID").orElseThrow();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_outbox_events WHERE event_type='REVIEW_CONFIGURATION_DEADLINE_UPDATED' AND correlation_id=?", Long.class, correlation)).isEqualTo(1);
        String after = jdbc.queryForObject("SELECT after_state FROM review_audit_entries WHERE action='REVIEW_CONFIGURATION_DEADLINE_UPDATED'", String.class);
        assertThat(json.readTree(after).path("assignments").size()).isEqualTo(2);
        assertThat(commonPatch(update(1, null), DevReviewFixtures.ALICE).statusCode()).isEqualTo(200);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_assignments WHERE due_at IS NULL", Long.class)).isEqualTo(12);
        assertThat(jdbc.queryForList("SELECT id FROM review_rubric_snapshots ORDER BY id", UUID.class)).isEqualTo(snapshots);
        assertThat(cancel(id, 0).statusCode()).isEqualTo(409);
        assertThat(cancel(id, 2).statusCode()).isEqualTo(204);
        assertThat(commonPatch(update(3, next), DevReviewFixtures.ALICE).statusCode()).isEqualTo(409);
    }

    @Test void commonDeadlinePreservesCompletedScoresAndSkipsCompletedAssignments() throws Exception {
        JsonNode item = allocate(); String id = item.path("assignmentId").asText();
        UUID reviewer = UUID.fromString(item.path("reviewerId").asText());
        assertThat(send("POST", "/assignments/" + id + "/reviews/batch", batch(id, reviewer), reviewer).statusCode()).isEqualTo(201);
        String scores = send("GET", "/assignments/" + id + "/reviews", null, reviewer).body();
        assertThat(commonPatch(update(0, Instant.now().plusSeconds(10000).toString()), DevReviewFixtures.ALICE).statusCode()).isEqualTo(200);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM submission_review_assignments WHERE due_at IS NOT NULL", Long.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_assignments WHERE submission_assignment_id=? AND due_at IS NULL", Long.class, UUID.fromString(id))).isEqualTo(3);
        assertThat(json.readTree(send("GET", "/assignments/" + id + "/reviews", null, reviewer).body())).isEqualTo(json.readTree(scores));
    }

    @Test void commonDeadlineValidatesScopeVersionAndInputBeforeChangingAnything() throws Exception {
        String id = allocate().path("assignmentId").asText();
        String next = Instant.now().plusSeconds(10000).toString();
        assertThat(commonPatch(update(0, next), DevReviewFixtures.BOB).statusCode()).isEqualTo(403);
        assertThat(commonPatch(update(0, Instant.now().minusSeconds(5).toString()), DevReviewFixtures.ALICE).statusCode()).isEqualTo(422);
        assertThat(commonPatch("{\"expectedVersion\":0}", DevReviewFixtures.ALICE).statusCode()).isEqualTo(422);
        assertThat(commonPatch("{\"expectedVersion\":0,\"dueAt\":null,\"reviewerId\":\"bad\"}", DevReviewFixtures.ALICE).statusCode()).isEqualTo(400);
        assertThat(commonPatch(update(1, next), DevReviewFixtures.ALICE).statusCode()).isEqualTo(409);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM submission_review_assignments WHERE due_at IS NOT NULL", Long.class)).isZero();
        assertThat(commonPatch(update(0, next), DevReviewFixtures.ALICE).statusCode()).isEqualTo(200);
        assertThat(commonPatch(update(0, Instant.now().plusSeconds(15000).toString()), DevReviewFixtures.ALICE).statusCode()).isEqualTo(409);
        jdbc.update("UPDATE review_rounds SET tenant_id=2 WHERE id=?", roundId(id));
        assertThat(commonPatch(update(1, null), DevReviewFixtures.ALICE).statusCode()).isEqualTo(404);
    }

    @Test void commonDeadlineRollsBackAllRowsAndVersionIfOutboxFails() throws Exception {
        String id = allocate().path("assignmentId").asText();
        jdbc.execute("ALTER TABLE review_outbox_events ADD CONSTRAINT block_common_deadline CHECK (event_type <> 'REVIEW_CONFIGURATION_DEADLINE_UPDATED')");
        try {
            assertThat(commonPatch(update(0, Instant.now().plusSeconds(10000).toString()), DevReviewFixtures.ALICE).statusCode()).isEqualTo(409);
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM submission_review_assignments WHERE due_at IS NULL AND management_version=0", Long.class)).isEqualTo(2);
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_assignments WHERE due_at IS NULL", Long.class)).isEqualTo(6);
            assertThat(jdbc.queryForObject("SELECT management_version FROM review_rounds WHERE id=?", Long.class, roundId(id))).isZero();
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_audit_entries WHERE action='REVIEW_CONFIGURATION_DEADLINE_UPDATED'", Long.class)).isZero();
        } finally { jdbc.execute("ALTER TABLE review_outbox_events DROP CONSTRAINT block_common_deadline"); }
    }

    @Test void concurrentCommonDeadlinesCommitOneConsistentTarget() throws Exception {
        allocate();
        String one = update(0, Instant.now().plusSeconds(12000).toString());
        String two = update(0, Instant.now().plusSeconds(14000).toString());
        try (ExecutorService pool = Executors.newFixedThreadPool(2)) {
            Future<HttpResponse<String>> first = pool.submit(() -> commonPatch(one, DevReviewFixtures.ALICE));
            Future<HttpResponse<String>> second = pool.submit(() -> commonPatch(two, DevReviewFixtures.ALICE));
            assertThat(List.of(first.get(20, TimeUnit.SECONDS).statusCode(), second.get(20, TimeUnit.SECONDS).statusCode())).containsExactlyInAnyOrder(200, 409);
        }
        assertThat(jdbc.queryForObject("SELECT COUNT(DISTINCT due_at) FROM review_assignments", Long.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_assignments WHERE due_at IS NOT NULL", Long.class)).isEqualTo(6);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_audit_entries WHERE action='REVIEW_CONFIGURATION_DEADLINE_UPDATED'", Long.class)).isEqualTo(1);
    }

    @Test void commonDeadlineRejectsAllCompletedAndInconsistentConfigurations() throws Exception {
        String id = allocate().path("assignmentId").asText();
        jdbc.update("UPDATE submission_review_assignments SET type='SELF' WHERE id=?", UUID.fromString(id));
        assertThat(commonPatch(update(0, Instant.now().plusSeconds(10000).toString()), DevReviewFixtures.ALICE).statusCode()).isEqualTo(503);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_assignments WHERE due_at IS NULL", Long.class)).isEqualTo(6);
        jdbc.update("UPDATE submission_review_assignments SET type='PEER' WHERE id=?", UUID.fromString(id));
        for (UUID parentId : jdbc.queryForList("SELECT id FROM submission_review_assignments", UUID.class)) {
            UUID reviewer = jdbc.queryForObject("SELECT reviewer_id FROM submission_review_assignments WHERE id=?", UUID.class, parentId);
            assertThat(send("POST", "/assignments/" + parentId + "/reviews/batch", batch(parentId.toString(), reviewer), reviewer).statusCode()).isEqualTo(201);
        }
        assertThat(commonPatch(update(0, Instant.now().plusSeconds(10000).toString()), DevReviewFixtures.ALICE).statusCode()).isEqualTo(409);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM answer_reviews", Long.class)).isEqualTo(6);
        assertThat(jdbc.queryForObject("SELECT management_version FROM review_rounds WHERE id=?", Long.class, roundId(id))).isZero();
    }

    private HttpResponse<String> commonPatch(String body, UUID user) throws Exception {
        return send("PATCH", "/assessments/" + DevReviewFixtures.ASSESSMENT + "/assignments?type=PEER", body, user);
    }

    @Test void managerListIsPagedScopedAndKeepsCancelledHistory() throws Exception {
        String id = allocate().path("assignmentId").asText();
        HttpResponse<String> listed = send("GET", "/management/assignments?page=0&size=1", null, DevReviewFixtures.ALICE);
        assertThat(listed.statusCode()).withFailMessage(listed.body()).isEqualTo(200);
        JsonNode page = json.readTree(listed.body());
        assertThat(page.path("totalElements").asLong()).isEqualTo(2);
        assertThat(page.path("totalPages").asInt()).isEqualTo(2);
        assertThat(page.path("content").size()).isEqualTo(1);
        JsonNode first = page.path("content").get(0);
        assertThat(first.path("criteria").size()).isEqualTo(3);
        assertThat(first.path("ownerId").asText()).isNotBlank();
        assertThat(first.path("progress").path("totalAnswers").asInt()).isEqualTo(3);
        assertThat(send("GET", "/management/assignments", null, DevReviewFixtures.BOB).statusCode()).isEqualTo(403);
        assertThat(send("GET", "/management/assignments?page=-1", null, DevReviewFixtures.ALICE).statusCode()).isEqualTo(422);
        assertThat(send("GET", "/management/assignments?size=101", null, DevReviewFixtures.ALICE).statusCode()).isEqualTo(422);
        assertThat(cancel(id, 0).statusCode()).isEqualTo(204);
        JsonNode history = json.readTree(send("GET", "/management/assignments", null, DevReviewFixtures.ALICE).body());
        assertThat(history.path("content").size()).isEqualTo(2);
        for (JsonNode row : history.path("content")) {
            assertThat(row.path("progress").path("status").asText()).isEqualTo("CANCELLED");
            assertThat(row.path("configurationVersion").asLong()).isEqualTo(1);
        }
        jdbc.update("UPDATE submission_review_assignments SET tenant_id=2 WHERE id=?", UUID.fromString(id));
        assertThat(json.readTree(send("GET", "/management/assignments", null, DevReviewFixtures.ALICE).body()).path("totalElements").asLong()).isEqualTo(1);
    }

    @Test void newRoundRetainsResultsAndSnapshotsAndRejectsStaleManagement() throws Exception {
        JsonNode old = allocate(); String oldId = old.path("assignmentId").asText();
        UUID reviewer = UUID.fromString(old.path("reviewerId").asText());
        assertThat(send("POST", "/assignments/" + oldId + "/reviews/batch", batch(oldId, reviewer), reviewer).statusCode()).isEqualTo(201);
        String savedReviews = send("GET", "/assignments/" + oldId + "/reviews", null, reviewer).body();
        List<UUID> oldSnapshots = jdbc.queryForList("SELECT id FROM review_rubric_snapshots ORDER BY id", UUID.class);
        assertThat(cancel(oldId, 0).statusCode()).isEqualTo(204);
        JsonNode fresh = allocate(); String freshId = fresh.path("assignmentId").asText();
        assertThat(freshId).isNotEqualTo(oldId);
        assertThat(roundId(freshId)).isNotEqualTo(roundId(oldId));
        assertThat(jdbc.queryForObject("SELECT round_number FROM review_rounds WHERE id=?", Integer.class, roundId(freshId))).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_rounds WHERE active=true", Long.class)).isEqualTo(1);
        assertThat(jdbc.queryForList("SELECT id FROM review_rubric_snapshots", UUID.class)).containsAll(oldSnapshots).hasSize(12);
        assertThat(json.readTree(send("GET", "/assignments/" + oldId + "/reviews", null, reviewer).body())).isEqualTo(json.readTree(savedReviews));
        assertThat(cancel(oldId, 0).statusCode()).isEqualTo(409);
        assertThat(cancel(oldId, 1).statusCode()).isEqualTo(409);
        assertThat(commonPatch(update(0, Instant.now().plusSeconds(10000).toString()), DevReviewFixtures.ALICE).statusCode()).isEqualTo(409);
        JsonNode retried = json.readTree(send("POST", "/assignments?type=PEER", allocationRequest(), DevReviewFixtures.ALICE).body());
        assertThat(retried.path("createdCount").asInt()).isZero();
        assertThat(retried.path("reusedCount").asInt()).isEqualTo(2);
        JsonNode history = json.readTree(send("GET", "/management/assignments", null, DevReviewFixtures.ALICE).body());
        assertThat(history.path("content").size()).isEqualTo(4);
        assertThat(commonPatch(update(2, Instant.now().plusSeconds(12000).toString()), DevReviewFixtures.ALICE).statusCode()).isEqualTo(200);
        assertThat(cancel(freshId, 3).statusCode()).isEqualTo(204);
        JsonNode third = allocate();
        assertThat(jdbc.queryForObject("SELECT round_number FROM review_rounds WHERE id=?", Integer.class, roundId(third.path("assignmentId").asText()))).isEqualTo(3);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM answer_reviews", Long.class)).isEqualTo(3);
    }

    @Test void concurrentRecreationCreatesOnlyOneNewRound() throws Exception {
        String id = allocate().path("assignmentId").asText();
        assertThat(cancel(id, 0).statusCode()).isEqualTo(204);
        try (ExecutorService pool = Executors.newFixedThreadPool(2)) {
            Future<HttpResponse<String>> one = pool.submit(() -> send("POST", "/assignments?type=PEER", allocationRequest(), DevReviewFixtures.ALICE));
            Future<HttpResponse<String>> two = pool.submit(() -> send("POST", "/assignments?type=PEER", allocationRequest(), DevReviewFixtures.ALICE));
            HttpResponse<String> first = one.get(20, TimeUnit.SECONDS); HttpResponse<String> second = two.get(20, TimeUnit.SECONDS);
            assertThat(first.statusCode()).withFailMessage(first.body()).isEqualTo(200);
            assertThat(second.statusCode()).withFailMessage(second.body()).isEqualTo(200);
            assertThat(json.readTree(first.body()).path("createdCount").asInt() + json.readTree(second.body()).path("createdCount").asInt()).isEqualTo(2);
        }
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_rounds", Long.class)).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM submission_review_assignments WHERE is_active=true", Long.class)).isEqualTo(2);
    }

    @Test void failedRecreationRollsBackNewRoundAndLeavesCancelledHistory() throws Exception {
        String id = allocate().path("assignmentId").asText();
        assertThat(cancel(id, 0).statusCode()).isEqualTo(204);
        ASSESSMENT.status = 503;
        assertThat(send("POST", "/assignments?type=PEER", allocationRequest(), DevReviewFixtures.ALICE).statusCode()).isEqualTo(503);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_rounds", Long.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_assignments", Long.class)).isEqualTo(6);
        ASSESSMENT.status = 200;
        allocate();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_rounds", Long.class)).isEqualTo(2);
    }

    @Test void migrationRemovesLegacySubmissionUniquenessThatBlocksNewRound() throws Exception {
        String id = allocate().path("assignmentId").asText();
        assertThat(cancel(id, 0).statusCode()).isEqualTo(204);
        jdbc.execute("ALTER TABLE submission_review_assignments ADD CONSTRAINT uk_submission_peer_assignment UNIQUE (tenant_id, submission_id, type)");
        try {
            assertThat(send("POST", "/assignments?type=PEER", allocationRequest(), DevReviewFixtures.ALICE).statusCode()).isEqualTo(409);
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_rounds", Long.class)).isEqualTo(1);
            String migration;
            try (java.io.InputStream stream = getClass().getResourceAsStream("/db/manual/exm012_review_round_generations.sql")) {
                migration = new String(java.util.Objects.requireNonNull(stream).readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
            }
            List<String> repairs = migration.lines().filter(line ->
                    line.startsWith("ALTER TABLE submission_review_assignments DROP CONSTRAINT")
                    || line.startsWith("DROP INDEX IF EXISTS uk_submission_peer_assignment")).toList();
            assertThat(repairs).hasSize(2);
            for (String statement : repairs) jdbc.execute(statement);
            allocate();
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_rounds", Long.class)).isEqualTo(2);
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM submission_review_assignments WHERE is_active=false", Long.class)).isEqualTo(2);
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_rubric_snapshots", Long.class)).isEqualTo(12);
        } finally {
            jdbc.execute("ALTER TABLE submission_review_assignments DROP CONSTRAINT IF EXISTS uk_submission_peer_assignment");
        }
    }

    private JsonNode allocate() throws Exception {
        HttpResponse<String> result = send("POST", "/assignments?type=PEER", allocationRequest(), DevReviewFixtures.ALICE);
        assertThat(result.statusCode()).withFailMessage(result.body()).isEqualTo(200);
        return json.readTree(result.body()).path("assignments").get(0);
    }
    private String allocationRequest() { return json.writeValueAsString(Map.of("assessmentId", DevReviewFixtures.ASSESSMENT, "rubricId", AssessmentRubricTestServer.RUBRIC_ONE, "versionNumber", 1)); }
    private String update(long version, String deadline) { return "{\"expectedVersion\":" + version + ",\"dueAt\":" + (deadline == null ? "null" : "\"" + deadline + "\"") + "}"; }
    private HttpResponse<String> patch(String id, String body, UUID user) throws Exception { return send("PATCH", "/assignments/" + id, body, user); }
    private HttpResponse<String> cancel(String id, long version) throws Exception { return send("DELETE", "/assessments/" + assessmentId(id) + "/assignments?type=PEER&expectedVersion=" + version, null, DevReviewFixtures.ALICE); }
    private UUID assessmentId(String id) { return jdbc.queryForObject("SELECT assessment_id FROM submission_review_assignments WHERE id = ?", UUID.class, UUID.fromString(id)); }
    private UUID roundId(String id) { return jdbc.queryForObject("SELECT round_id FROM submission_review_assignments WHERE id = ?", UUID.class, UUID.fromString(id)); }
    private String batch(String id, UUID user) throws Exception {
        JsonNode form = json.readTree(send("GET", "/assignments/" + id + "/form", null, user).body());
        List<Map<String,Object>> answers = new ArrayList<>();
        for (JsonNode answer : form.path("answers")) {
            List<Map<String,Object>> criteria = new ArrayList<>();
            for (JsonNode criterion : answer.path("rubric").path("criteria")) criteria.add(Map.of("criterionId", criterion.path("criterionId").asText(), "score", 1, "comment", "Reasoned review feedback"));
            answers.add(Map.of("requestId", UUID.randomUUID(), "answerId", answer.path("answerId").asText(), "type", "PEER", "criteria", criteria));
        }
        return json.writeValueAsString(Map.of("answers", answers));
    }
    private HttpResponse<String> send(String method, String path, String body, UUID user) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/answer-reviews" + path)).header("X-Dev-User", user.toString()).header("Content-Type", "application/json").method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
    }
}
