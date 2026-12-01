package org.example.gradingservice;

import java.net.URI;
import java.net.http.*;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;
import org.example.gradingservice.dto.ReviewEligibilityContext;
import org.example.gradingservice.dto.ReviewSubmittedWork;
import org.example.gradingservice.dto.ReviewAnswerContent;
import org.example.gradingservice.enums.ReviewAnswerType;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.example.gradingservice.helper.DevReviewFixtures;
import org.example.gradingservice.service.ReviewEligibilityProvider;
import org.example.gradingservice.service.ReviewResultReleaseProvider;
import org.example.gradingservice.service.ReviewSubmittedWorkProvider;
import org.example.gradingservice.service.ReviewEventSink;
import org.example.gradingservice.service.impl.ReviewOutboxDelivery;
import org.example.gradingservice.repository.ReviewOutboxRepository;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@ActiveProfiles("dev")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "app.review.dev-seed.enabled=true", "app.review.dev-assignment.enabled=true", "app.review.gemini.model=test-model",
        "spring.datasource.url=jdbc:h2:mem:self-anonymous-eligibility-test;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop", "app.api.title=Test", "app.api.description=Test", "app.api.version=test",
        "app.api.contact.name=Test", "app.api.contact.email=test@example.invalid",
        "eureka.client.enabled=false", "spring.cloud.discovery.enabled=false",
        "logging.level.org.springframework.boot.security.autoconfigure=ERROR"
})
class SelfAnonymousEligibilityApiIntegrationTest {
    private static final AssessmentRubricTestServer ASSESSMENT = new AssessmentRubricTestServer();
    @DynamicPropertySource static void properties(DynamicPropertyRegistry registry) {
        registry.add("app.review.assessment.base-url", ASSESSMENT::baseUrl);
    }
    @AfterAll static void closeServer() { ASSESSMENT.close(); }
    @LocalServerPort private int port;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private DevReviewFixtures fixtures;
    @MockitoBean
    private ReviewEligibilityProvider eligibility;
    @MockitoBean
    private ReviewResultReleaseProvider release;
    @MockitoBean
    private ReviewSubmittedWorkProvider source;
    @MockitoBean private org.example.gradingservice.service.impl.GeminiReviewClient gemini;
    @MockitoBean private ReviewEventSink sink;
    @Autowired private ReviewOutboxDelivery delivery;
    @Autowired private PlatformTransactionManager transactions;
    @Autowired private ReviewOutboxRepository outbox;

    private final HttpClient http = HttpClient.newHttpClient();
    private final JsonMapper json = JsonMapper.builder().build();
    @BeforeEach void clean() {
        for (String table : List.of("review_approvals", "review_ai_drafts", "review_audit_entries", "review_outbox_events", "answer_review_criteria", "answer_reviews", "review_snapshot_criteria", "review_rubric_snapshots",
                "review_assignments", "submission_review_answers", "submission_review_assignments", "review_rounds", "review_allocation_locks")) jdbc.update("DELETE FROM " + table);
        ASSESSMENT.status = 200; ASSESSMENT.overrideBody = null; ASSESSMENT.failOnRequest = Integer.MAX_VALUE;
        reset(eligibility, release, source, sink, gemini);
        when(eligibility.isEligible(any())).thenAnswer(call -> fixtures.isEligible(call.getArgument(0)));
        when(release.isReleased(any(), any(), any())).thenReturn(true);
        when(source.getSubmittedWorks(any(), any())).thenAnswer(call -> fixtures.getSubmittedWorks(call.getArgument(0), call.getArgument(1)));
    }
    @Test void selfAssignsWholeWorkToItsOwnerAndScoresAllThreeAnswers() throws Exception {
        JsonNode result = ok(post("/assignments?type=SELF", request(false), DevReviewFixtures.ALICE));
        assertThat(result.path("createdCount").asInt()).isEqualTo(2);
        assertThat(count("submission_review_assignments")).isEqualTo(2);
        for (JsonNode item : result.path("assignments")) {
            UUID reviewer = UUID.fromString(item.path("reviewerId").asText());
            UUID expected = item.path("submissionId").asText().equals(DevReviewFixtures.ALICE_SUBMISSION.toString()) ? DevReviewFixtures.ALICE : DevReviewFixtures.BOB;
            assertThat(reviewer).isEqualTo(expected);
            assertThat(item.path("type").asText()).isEqualTo("SELF");
            String id = item.path("assignmentId").asText();
            assertThat(ok(get("/assignments/" + id + "/form", reviewer)).path("answers").size()).isEqualTo(3);
            assertThat(post("/assignments/" + id + "/reviews/batch", batch(id, reviewer), reviewer).statusCode()).isEqualTo(201);
            assertThat(ok(get("/assignments/" + id + "/reviews", reviewer)).size()).isEqualTo(3);
        }
        assertThat(count("answer_reviews")).isEqualTo(6);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_assignments WHERE owner_id <> reviewer_id", Long.class)).isZero();
    }
    @Test void selfAllowsOneSubmittedOwnerWhilePeerStillRequiresTwo() throws Exception {
        when(source.getSubmittedWorks(DevReviewFixtures.TENANT, DevReviewFixtures.ASSESSMENT))
                .thenReturn(List.of(fixtures.getSubmittedWorks(DevReviewFixtures.TENANT, DevReviewFixtures.ASSESSMENT).get(0)));
        assertThat(post("/assignments?type=PEER", request(false), DevReviewFixtures.ALICE).statusCode()).isEqualTo(422);
        assertThat(ok(post("/assignments?type=SELF", request(false), DevReviewFixtures.ALICE)).path("createdCount").asInt()).isEqualTo(1);
    }
    @Test void selfRetryIsIdempotentAndDoesNotReplacePeerAssignments() throws Exception {
        JsonNode peer = ok(post("/assignments?type=PEER", request(false), DevReviewFixtures.ALICE));
        JsonNode self = ok(post("/assignments?type=SELF", request(false), DevReviewFixtures.ALICE));
        JsonNode again = ok(post("/assignments?type=SELF", request(false), DevReviewFixtures.ALICE));
        assertThat(again.path("createdCount").asInt()).isZero();
        assertThat(again.path("reusedCount").asInt()).isEqualTo(2);
        assertThat(again.path("assignments")).isEqualTo(self.path("assignments"));
        assertThat(ok(get("/assignments?type=SELF", DevReviewFixtures.ALICE)).path("totalElements").asInt()).isEqualTo(1);
        assertThat(ok(get("/assignments?type=PEER", DevReviewFixtures.ALICE)).path("totalElements").asInt()).isEqualTo(1);
        assertThat(peer.path("assignments").get(0).path("assignmentId")).isNotEqualTo(self.path("assignments").get(0).path("assignmentId"));
        assertThat(count("review_assignments")).isEqualTo(12);
    }
    @Test void selfCreationIsManagerOnlyAndAnonymousSelfIsRejected() throws Exception {
        assertThat(post("/assignments?type=SELF", request(false), DevReviewFixtures.BOB).statusCode()).isEqualTo(403);
        assertThat(post("/assignments?type=SELF", request(true), DevReviewFixtures.ALICE).statusCode()).isEqualTo(422);
        assertThat(count("submission_review_assignments")).isZero();
    }
    @Test void selfAndPeerCanAllocateConcurrentlyWithoutDuplicates() throws Exception {
        try (ExecutorService pool = Executors.newFixedThreadPool(2)) {
            Future<HttpResponse<String>> self = pool.submit(() -> post("/assignments?type=SELF", request(false), DevReviewFixtures.ALICE));
            Future<HttpResponse<String>> peer = pool.submit(() -> post("/assignments?type=PEER", request(false), DevReviewFixtures.ALICE));
            assertThat(ok(self.get(30, TimeUnit.SECONDS)).path("createdCount").asInt()).isEqualTo(2);
            assertThat(ok(peer.get(30, TimeUnit.SECONDS)).path("createdCount").asInt()).isEqualTo(2);
        }
        assertThat(count("submission_review_assignments")).isEqualTo(4);
        assertThat(count("review_assignments")).isEqualTo(12);
    }
    @Test void anonymousReviewerSeesStableAliasesWithoutSourceSubmissionOrAuthorIds() throws Exception {
        JsonNode item = peer(true);
        String id = item.path("assignmentId").asText();
        JsonNode list = ok(get("/assignments", DevReviewFixtures.BOB)).path("content").get(0);
        assertThat(list.path("anonymous").asBoolean()).isTrue();
        assertThat(list.has("submissionId")).isFalse();
        JsonNode detail = ok(get("/assignments/" + id + "/form", DevReviewFixtures.BOB));
        assertThat(detail.path("submissionId").isNull()).isTrue();
        assertThat(detail.has("ownerId")).isFalse();
        assertThat(detail.toString()).doesNotContain(DevReviewFixtures.ALICE.toString(), DevReviewFixtures.ALICE_SUBMISSION.toString());
        JsonNode form = ok(get("/assignments/" + id + "/form", DevReviewFixtures.BOB));
        Set<String> original = new HashSet<>();
        for (JsonNode answer : item.path("answers")) original.add(answer.path("answerId").asText());
        for (int index = 0; index < 3; index++) {
            String alias = detail.path("answers").get(index).path("answerId").asText();
            assertThat(original).doesNotContain(alias);
            assertThat(form.path("answers").get(index).path("answerId").asText()).isEqualTo(alias);
            assertThat(form.path("answers").get(index).path("rubric").path("answerId").asText()).isEqualTo(alias);
        }
        assertThat(ok(get("/assignments/" + id + "/form", DevReviewFixtures.BOB))).isEqualTo(detail);
        assertThat(post("/assignments/" + id + "/reviews/batch", batch(id, DevReviewFixtures.BOB), DevReviewFixtures.BOB).statusCode()).isEqualTo(201);
        JsonNode results = ok(get("/assignments/" + id + "/reviews", DevReviewFixtures.BOB));
        for (int index = 0; index < 3; index++) {
            assertThat(results.get(index).has("reviewerId")).isFalse();
            assertThat(results.get(index).path("answerId")).isEqualTo(detail.path("answers").get(index).path("answerId"));
        }
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM answer_reviews WHERE answer_id IN (?, ?, ?)", Long.class,
                DevReviewFixtures.ALICE_ANSWER, DevReviewFixtures.ALICE_ANSWER_TWO, DevReviewFixtures.ALICE_ANSWER_THREE)).isEqualTo(3);
    }
    @Test void ownerReceivesAnonymousFeedbackWithoutReviewerIdentityAtAnyLevel() throws Exception {
        String id = peer(true).path("assignmentId").asText();
        assertThat(post("/assignments/" + id + "/reviews/batch", batch(id, DevReviewFixtures.BOB), DevReviewFixtures.BOB).statusCode()).isEqualTo(201);
        assertThat(ok(get(received(), DevReviewFixtures.ALICE)).size()).isZero();
        approve(id,batch(id,DevReviewFixtures.BOB));
        JsonNode received = ok(get(received(), DevReviewFixtures.ALICE));
        assertThat(received.size()).isEqualTo(1);
        assertThat(received.get(0).path("anonymous").asBoolean()).isTrue();
        assertThat(received.get(0).has("reviewerId")).isFalse();
        for (JsonNode answer : received.get(0).path("answers")) assertThat(answer.has("reviewerId")).isFalse();
        assertThat(received.toString()).doesNotContain(DevReviewFixtures.BOB.toString());
        assertThat(get(received(), DevReviewFixtures.BOB).statusCode()).isEqualTo(404);
        assertThat(get(received(), DevReviewFixtures.OTHER_USER).statusCode()).isEqualTo(404);
    }
    @Test void namedPeerFeedbackDisclosesReviewerOnlyWhenAnonymityIsOff() throws Exception {
        String id = peer(false).path("assignmentId").asText();
        post("/assignments/" + id + "/reviews/batch", batch(id, DevReviewFixtures.BOB), DevReviewFixtures.BOB);
        approve(id,batch(id,DevReviewFixtures.BOB));
        JsonNode received = ok(get(received(), DevReviewFixtures.ALICE)).get(0);
        assertThat(received.path("reviewerId").asText()).isEqualTo(DevReviewFixtures.BOB.toString());
        for (JsonNode answer : received.path("answers")) assertThat(answer.path("reviewerId").asText()).isEqualTo(DevReviewFixtures.BOB.toString());
    }
    @Test void anonymousSourceIdsAndLegacyRoutesCannotBypassAliasMapping() throws Exception {
        JsonNode item = peer(true);
        String id = item.path("assignmentId").asText();
        JsonNode form = ok(get("/assignments/" + id + "/form", DevReviewFixtures.BOB)).path("answers").get(0);
        Map<String, Object> single = single(form);
        single.put("answerId", DevReviewFixtures.ALICE_ANSWER.toString());
        String raw = json.writeValueAsString(single);
        assertThat(post("/assignments/" + id + "/reviews/batch", "{\"answers\":[" + raw + "]}", DevReviewFixtures.BOB).statusCode()).isEqualTo(404);
        assertThat(post("", raw, DevReviewFixtures.BOB).statusCode()).isEqualTo(404);
        assertThat(count("answer_reviews")).isZero();
    }
    @Test void aliasFromAnotherAnonymousAssignmentCannotBeUsedForThisWork() throws Exception {
        JsonNode allocated = ok(post("/assignments?type=PEER", request(true), DevReviewFixtures.ALICE)).path("assignments");
        String firstId = allocated.get(0).path("assignmentId").asText();
        String otherId = allocated.get(1).path("assignmentId").asText();
        JsonNode first = ok(get("/assignments/" + firstId + "/form", DevReviewFixtures.BOB)).path("answers").get(0);
        JsonNode other = ok(get("/assignments/" + otherId + "/form", DevReviewFixtures.ALICE)).path("answers").get(0);
        Map<String, Object> request = single(first);
        request.put("answerId", other.path("answerId").asText());
        assertThat(post("/assignments/" + firstId + "/reviews/batch", json.writeValueAsString(Map.of("answers", List.of(request))), DevReviewFixtures.BOB).statusCode()).isEqualTo(404);
        assertThat(count("answer_reviews")).isZero();
    }

    @Test void anonymousBatchRetryKeepsTheSamePublicAliasesAndReviews() throws Exception {
        String id = peer(true).path("assignmentId").asText();
        String body = batch(id, DevReviewFixtures.BOB);
        HttpResponse<String> saved = post("/assignments/" + id + "/reviews/batch", body, DevReviewFixtures.BOB);
        HttpResponse<String> retry = post("/assignments/" + id + "/reviews/batch", body, DevReviewFixtures.BOB);
        assertThat(saved.statusCode()).isEqualTo(201);
        assertThat(retry.statusCode()).isEqualTo(201);
        JsonNode first = json.readTree(saved.body()), again = json.readTree(retry.body());
        for (int index = 0; index < 3; index++) {
            assertThat(again.get(index).path("id")).isEqualTo(first.get(index).path("id"));
            assertThat(again.get(index).path("answerId")).isEqualTo(first.get(index).path("answerId"));
        }
        assertThat(count("answer_reviews")).isEqualTo(3);
    }
    @Test void anonymityCannotBeChangedByReallocatingExistingReviews() throws Exception {
        peer(true);
        assertThat(post("/assignments?type=PEER", request(false), DevReviewFixtures.ALICE).statusCode()).isEqualTo(409);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM submission_review_assignments WHERE anonymous = true", Long.class)).isEqualTo(2);
    }
    @Test void releasePolicyBlocksFeedbackAndIncompleteBatchesAreNotPublished() throws Exception {
        String id = peer(true).path("assignmentId").asText();
        JsonNode first = ok(get("/assignments/" + id + "/form", DevReviewFixtures.BOB)).path("answers").get(0);
        assertThat(post("/assignments/" + id + "/reviews/batch", json.writeValueAsString(Map.of("answers", List.of(single(first)))), DevReviewFixtures.BOB).statusCode()).isEqualTo(422);
        assertThat(ok(get(received(), DevReviewFixtures.ALICE)).size()).isZero();
        assertThat(count("answer_reviews")).isZero();
        assertThat(post("/assignments/" + id + "/reviews/batch", batch(id, DevReviewFixtures.BOB), DevReviewFixtures.BOB).statusCode()).isEqualTo(201);
        when(release.isReleased(any(), any(), any())).thenReturn(false);
        assertThat(get(received(), DevReviewFixtures.ALICE).statusCode()).isEqualTo(403);
    }
    @Test void revokedReviewerCannotOpenRubricContentOrSubmitEvenWithActiveAssignment() throws Exception {
        String id = peer(false).path("assignmentId").asText();
        String body = batch(id, DevReviewFixtures.BOB);
        when(eligibility.isEligible(any())).thenAnswer(call -> {
            ReviewEligibilityContext context = call.getArgument(0);
            return !DevReviewFixtures.BOB.equals(context.getReviewerId()) && fixtures.isEligible(context);
        });
        for (String path : List.of("/form", "/reviews")) assertThat(get("/assignments/" + id + path, DevReviewFixtures.BOB).statusCode()).isEqualTo(403);
        assertThat(post("/assignments/" + id + "/reviews/batch", body, DevReviewFixtures.BOB).statusCode()).isEqualTo(403);
        assertThat(count("answer_reviews")).isZero();
    }
    @Test void ineligibleSelfParticipantRollsBackEarlierCreatedWorksAndSnapshots() throws Exception {
        when(eligibility.isEligible(any())).thenAnswer(call -> {
            ReviewEligibilityContext context = call.getArgument(0);
            return !DevReviewFixtures.BOB.equals(context.getReviewerId()) && fixtures.isEligible(context);
        });
        assertThat(post("/assignments?type=SELF", request(false), DevReviewFixtures.ALICE).statusCode()).isEqualTo(403);
        for (String table : List.of("submission_review_assignments", "submission_review_answers", "review_assignments", "review_rubric_snapshots", "review_snapshot_criteria")) assertThat(count(table)).isZero();
    }
    @Test void unavailableEligibilityFailsClosedInsteadOfTreatingAnAssignmentAsPermission() throws Exception {
        String id = peer(false).path("assignmentId").asText();
        when(eligibility.isEligible(any())).thenThrow(new ReviewIntegrationUnavailableException("Eligibility unavailable"));
        assertThat(get("/assignments/" + id + "/form", DevReviewFixtures.BOB).statusCode()).isEqualTo(503);
        assertThat(post("/assignments?type=SELF", request(false), DevReviewFixtures.ALICE).statusCode()).isEqualTo(503);
    }
    @Test void removedSingleSubmitRoutesRejectRequestsWithoutWritingReviews() throws Exception {
        String id = peer(false).path("assignmentId").asText();
        String body = batch(id, DevReviewFixtures.BOB);
        assertThat(post("", body, DevReviewFixtures.BOB).statusCode()).isEqualTo(404);
        assertThat(post("/assignments/" + id + "/reviews", body, DevReviewFixtures.BOB).statusCode()).isEqualTo(405);
        assertThat(count("answer_reviews")).isZero();
    }
    @Test void openApiExposesRequiredAssignmentTypeAsQueryEnumOutsideTheBody() throws Exception {
        HttpResponse<String> response = http.send(HttpRequest.newBuilder(
                URI.create("http://localhost:" + port + "/v3/api-docs")).GET().build(), HttpResponse.BodyHandlers.ofString());
        assertThat(response.statusCode()).isEqualTo(200);
        JsonNode document = json.readTree(response.body());
        JsonNode parameters = document.path("paths").path("/api/v1/answer-reviews/assignments").path("post").path("parameters");
        JsonNode typeParameter = null;
        for (JsonNode parameter : parameters) {
            if ("type".equals(parameter.path("name").asText())) typeParameter = parameter;
        }
        assertThat(typeParameter).isNotNull();
        assertThat(typeParameter.path("in").asText()).isEqualTo("query");
        assertThat(typeParameter.path("required").asBoolean()).isTrue();
        List<String> choices = new ArrayList<>();
        for (JsonNode choice : typeParameter.path("schema").path("enum")) choices.add(choice.asText());
        assertThat(choices).containsExactlyInAnyOrder("SELF", "PEER", "INSTRUCTOR");
        assertThat(document.path("components").path("schemas").path("AutoReviewAssignmentRequest")
                .path("properties").has("type")).isFalse();
    }

    @Test void assignmentTypeIsRequiredAndMustBeSupported() throws Exception {
        String body = request(false);
        for (String path : List.of("/assignments", "/assignments?type=", "/assignments?type=INVALID")) {
            assertThat(post(path, body, DevReviewFixtures.ALICE).statusCode()).isEqualTo(400);
        }
        // Dynamic PATCH/DELETE assignment URL now exists; POST remains unsupported.
        assertThat(post("/assignments/self", body, DevReviewFixtures.ALICE).statusCode()).isEqualTo(405);
        assertThat(count("submission_review_assignments")).isZero();
    }
    @Test void formShowsMultipleChoiceContentWithoutScoringRubric() throws Exception {
        List<ReviewSubmittedWork> works = new ArrayList<>();
        for (ReviewSubmittedWork work : fixtures.getSubmittedWorks(DevReviewFixtures.TENANT, DevReviewFixtures.ASSESSMENT)) {
            List<ReviewAnswerContent> answers = new ArrayList<>(work.getAnswers());
            answers.add(new ReviewAnswerContent(work.getTenantId(), UUID.randomUUID(), work.getOwnerId(),
                    ReviewAnswerType.MULTIPLE_CHOICE, "Java có hỗ trợ OOP không?", "Có", null));
            works.add(new ReviewSubmittedWork(work.getTenantId(), work.getAssessmentId(), work.getAssessmentTitle(),
                    work.getSubmissionId(), work.getOwnerId(), answers));
        }
        when(source.getSubmittedWorks(any(), any())).thenReturn(works);
        String id = peer(true).path("assignmentId").asText();
        JsonNode form = ok(get("/assignments/" + id + "/form", DevReviewFixtures.BOB));
        assertThat(form.path("answers").size()).isEqualTo(4);
        JsonNode multipleChoice = form.path("answers").get(3);
        assertThat(multipleChoice.path("questionContent").asText()).isEqualTo("Java có hỗ trợ OOP không?");
        assertThat(multipleChoice.path("answerContent").asText()).isEqualTo("Có");
        assertThat(multipleChoice.path("reviewable").asBoolean()).isFalse();
        assertThat(multipleChoice.path("rubric").isNull()).isTrue();
        assertThat(post("/assignments/" + id + "/reviews/batch", batch(id, DevReviewFixtures.BOB), DevReviewFixtures.BOB).statusCode()).isEqualTo(201);
        assertThat(count("answer_reviews")).isEqualTo(3);
    }
    @Test void oldContentAndRubricEndpointsAreRemoved() throws Exception {
        String id = peer(false).path("assignmentId").asText();
        for (String suffix : List.of("/submission", "/rubric")) {
            assertThat(get("/assignments/" + id + suffix, DevReviewFixtures.BOB).statusCode()).isEqualTo(404);
        }
        assertThat(count("answer_reviews")).isZero();
    }
    @Test void progressTracksWholeSubmissionAndCompletedWorkStaysSubmittedAfterDeadline() throws Exception {
        String id = peer(false).path("assignmentId").asText();
        JsonNode assigned = ok(get("/assignments", DevReviewFixtures.BOB)).path("content").get(0).path("progress");
        assertThat(assigned.path("status").asText()).isEqualTo("ASSIGNED");
        assertThat(assigned.path("totalAnswers").asInt()).isEqualTo(3);
        assertThat(assigned.path("remainingAnswers").asInt()).isEqualTo(3);
        String body = batch(id, DevReviewFixtures.BOB);
        assertThat(post("/assignments/" + id + "/reviews/batch", body, DevReviewFixtures.BOB).statusCode()).isEqualTo(201);
        jdbc.update("UPDATE submission_review_assignments SET due_at = ? WHERE id = ?", Instant.now().minusSeconds(60), UUID.fromString(id));
        JsonNode progress = ok(get("/assignments", DevReviewFixtures.BOB)).path("content").get(0).path("progress");
        assertThat(progress.path("status").asText()).isEqualTo("SUBMITTED");
        assertThat(progress.path("reviewedAnswers").asInt()).isEqualTo(3);
        assertThat(progress.path("remainingAnswers").asInt()).isZero();
        assertThat(progress.path("submittedAt").isString()).isTrue();
    }
    @Test void unsubmittedOverdueWorkIsVisibleWithCorrectProgress() throws Exception {
        String id = peer(false).path("assignmentId").asText();
        jdbc.update("UPDATE submission_review_assignments SET due_at = ? WHERE id = ?", Instant.now().minusSeconds(60), UUID.fromString(id));
        JsonNode progress = ok(get("/assignments", DevReviewFixtures.BOB)).path("content").get(0).path("progress");
        assertThat(progress.path("status").asText()).isEqualTo("OVERDUE");
        assertThat(progress.path("reviewedAnswers").asInt()).isZero();
    }
    @Test void auditAndOutboxAreAtomicCorrelatedAndNotDuplicatedByRetries() throws Exception {
        JsonNode first = peer(true);
        String id = first.path("assignmentId").asText();
        assertThat(count("review_audit_entries")).isEqualTo(2);
        assertThat(count("review_outbox_events")).isEqualTo(2);
        peer(true);
        assertThat(count("review_outbox_events")).isEqualTo(2);
        String body = batch(id, DevReviewFixtures.BOB);
        HttpResponse<String> saved = post("/assignments/" + id + "/reviews/batch", body, DevReviewFixtures.BOB);
        assertThat(saved.statusCode()).isEqualTo(201);
        String correlation = saved.headers().firstValue("X-Correlation-ID").orElseThrow();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_audit_entries WHERE correlation_id = ? AND actor_id = ?", Long.class,
                correlation, DevReviewFixtures.BOB)).isEqualTo(5);
        String before = jdbc.queryForObject("SELECT before_state FROM review_audit_entries WHERE aggregate_id = ? AND action = 'SUBMISSION_REVIEW_SUBMITTED'", String.class, UUID.fromString(id));
        String after = jdbc.queryForObject("SELECT after_state FROM review_audit_entries WHERE aggregate_id = ? AND action = 'SUBMISSION_REVIEW_SUBMITTED'", String.class, UUID.fromString(id));
        assertThat(json.readTree(before).path("status").asText()).isEqualTo("ASSIGNED");
        assertThat(json.readTree(after).path("status").asText()).isEqualTo("SUBMITTED");
        assertThat(count("review_outbox_events")).isEqualTo(7);
        assertThat(post("/assignments/" + id + "/reviews/batch", body, DevReviewFixtures.BOB).statusCode()).isEqualTo(201);
        assertThat(count("review_audit_entries")).isEqualTo(7);
        assertThat(count("review_outbox_events")).isEqualTo(7);
        verifyNoInteractions(sink); // No uncommitted event is sent during the business transaction.
    }
    @Test void invalidBatchRollsBackReviewsAuditAndOutboxTogether() throws Exception {
        String id = peer(false).path("assignmentId").asText();
        String body = batch(id, DevReviewFixtures.BOB).replace("\"score\":3", "\"score\":4");
        assertThat(post("/assignments/" + id + "/reviews/batch", body, DevReviewFixtures.BOB).statusCode()).isEqualTo(422);
        assertThat(count("answer_reviews")).isZero();
        assertThat(count("review_audit_entries")).isEqualTo(2);
        assertThat(count("review_outbox_events")).isEqualTo(2);
    }
    @Test void outboxFailureCannotCommitBusinessDataWithoutItsAudit() throws Exception {
        String id = peer(false).path("assignmentId").asText();
        // Force a real database constraint failure for new outbox rows, after allocation committed.
        jdbc.execute("ALTER TABLE review_outbox_events ADD CONSTRAINT test_block_submit CHECK (event_type = 'REVIEW_ASSIGNED')");
        try {
            assertThat(post("/assignments/" + id + "/reviews/batch", batch(id, DevReviewFixtures.BOB), DevReviewFixtures.BOB).statusCode()).isEqualTo(409);
            assertThat(count("answer_reviews")).isZero();
            assertThat(count("review_audit_entries")).isEqualTo(2);
            assertThat(count("review_outbox_events")).isEqualTo(2);
        } finally { jdbc.execute("ALTER TABLE review_outbox_events DROP CONSTRAINT test_block_submit"); }
    }
    @Test void outboxRetriesStableEventIdAndReceiverDeduplicatesAfterLostAcknowledgement() throws Exception {
        peer(false);
        Set<UUID> effects = new HashSet<>();
        List<UUID> calls = new ArrayList<>();
        doAnswer(call -> {
            UUID id = call.getArgument(0); calls.add(id); effects.add(id);
            if (calls.size() == 1) throw new IllegalStateException("ACK lost after receiver committed");
            return null;
        }).when(sink).publish(any(), any(), any(), any(), any(), any(), any());
        assertThat(delivery.deliverNext()).isTrue();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_outbox_events WHERE attempts = 1 AND published_at IS NULL", Long.class)).isEqualTo(1);
        jdbc.update("UPDATE review_outbox_events SET next_attempt_at = ? WHERE id = ?", Instant.now().minusSeconds(1), calls.get(0));
        // Ensure the failed first event is retried before the second pending event.
        assertThat(delivery.deliverNext()).isTrue();
        assertThat(calls).hasSize(2);
        assertThat(calls.get(1)).isEqualTo(calls.get(0));
        assertThat(effects).hasSize(1);
        assertThat(jdbc.queryForObject("SELECT attempts FROM review_outbox_events WHERE id = ?", Integer.class, calls.get(0))).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_outbox_events WHERE id = ? AND published_at IS NOT NULL", Long.class, calls.get(0))).isEqualTo(1);
    }
    @Test void outboxAcknowledgementRollbackLeavesEventPendingForRedelivery() throws Exception {
        peer(false);
        TransactionTemplate tx = new TransactionTemplate(transactions);
        tx.executeWithoutResult(status -> {
            delivery.deliverNext();
            status.setRollbackOnly();
        });
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_outbox_events WHERE published_at IS NOT NULL", Long.class)).isZero();
    }
    @Test void instructorCorrectsWithoutReplacingStudentScoresAndApprovalCannotBeOverwritten() throws Exception {
        String id = peer(true).path("assignmentId").asText();
        String original = batch(id,DevReviewFixtures.BOB);
        assertThat(post("/assignments/"+id+"/reviews/batch",original,DevReviewFixtures.BOB).statusCode()).isEqualTo(201);
        assertThat(ok(get(received(),DevReviewFixtures.ALICE)).size()).isZero();
        String corrected = original.replace("\"score\":3","\"score\":2");
        String request = approval(id,corrected);
        assertThat(post("/instructor/assignments/"+id+"/approval",request,DevReviewFixtures.BOB).statusCode()).isEqualTo(403);
        assertThat(post("/instructor/assignments/"+id+"/approval",request,DevReviewFixtures.OTHER_USER).statusCode()).isEqualTo(403);
        assertThat(post("/instructor/assignments/"+id+"/approval",request,DevReviewFixtures.CHARLIE).statusCode()).isEqualTo(200);
        assertThat(post("/instructor/assignments/"+id+"/approval",request,DevReviewFixtures.CHARLIE).statusCode()).isEqualTo(200);
        assertThat(count("review_approvals")).isEqualTo(1);
        assertThat(ok(get("/assignments/"+id+"/reviews",DevReviewFixtures.BOB)).get(0).path("totalScore").asInt()).isEqualTo(9);
        JsonNode received = ok(get(received(),DevReviewFixtures.ALICE));
        assertThat(received.get(0).path("answers").get(0).path("totalScore").asInt()).isEqualTo(6);
        assertThat(received.toString()).doesNotContain(DevReviewFixtures.BOB.toString());
        assertThat(post("/instructor/assignments/"+id+"/approval",approval(id,original),DevReviewFixtures.CHARLIE).statusCode()).isEqualTo(409);
        when(release.isReleased(any(),any(),any())).thenReturn(false);
        assertThat(get(received(),DevReviewFixtures.ALICE).statusCode()).isEqualTo(403);
    }
    @Test void instructorDirectGradingIsSeparateFromPeerAndAutomaticallyApproved() throws Exception {
        JsonNode assigned = ok(post("/assignments?type=INSTRUCTOR",request(false),DevReviewFixtures.ALICE));
        assertThat(assigned.path("createdCount").asInt()).isEqualTo(2);
        for (JsonNode item : assigned.path("assignments")) {
            assertThat(item.path("reviewerId").asText()).isEqualTo(DevReviewFixtures.CHARLIE.toString());
            String id = item.path("assignmentId").asText();
            assertThat(post("/assignments/"+id+"/reviews/batch",batch(id,DevReviewFixtures.CHARLIE),DevReviewFixtures.CHARLIE).statusCode()).isEqualTo(201);
            assertThat(ok(get("/assignments/"+id+"/form",DevReviewFixtures.CHARLIE)).path("approval").path("status").asText()).isEqualTo("APPROVED");
        }
        assertThat(count("review_approvals")).isEqualTo(2);
        assertThat(jdbc.queryForObject("select count(*) from review_outbox_events where event_type='REVIEW_CHECK_REQUESTED'",Long.class)).isZero();
        assertThat(ok(get(received(),DevReviewFixtures.ALICE)).size()).isEqualTo(1);
    }
    @Test void incompleteOrInvalidCorrectionsCannotBeApprovedAndPendingReviewEmitsOneNotification() throws Exception {
        String id = peer(false).path("assignmentId").asText();
        String original = batch(id,DevReviewFixtures.BOB);
        assertThat(post("/instructor/assignments/"+id+"/approval",approval(id,original),DevReviewFixtures.CHARLIE).statusCode()).isEqualTo(409);
        post("/assignments/"+id+"/reviews/batch",original,DevReviewFixtures.BOB);
        post("/assignments/"+id+"/reviews/batch",original,DevReviewFixtures.BOB);
        assertThat(jdbc.queryForObject("select count(*) from review_outbox_events where event_type='REVIEW_CHECK_REQUESTED'",Long.class)).isEqualTo(1);
        String invalid = original.replace("\"score\":3","\"score\":11");
        assertThat(post("/instructor/assignments/"+id+"/approval",approval(id,invalid),DevReviewFixtures.CHARLIE).statusCode()).isIn(400,422);
        assertThat(count("review_approvals")).isZero();
        assertThat(ok(get("/instructor/assignments",DevReviewFixtures.CHARLIE)).size()).isEqualTo(2);
        assertThat(get("/instructor/assignments",DevReviewFixtures.ALICE).statusCode()).isEqualTo(403);
        assertThat(post("/assignments/"+id+"/ai-proposals","{\"requestId\":\""+UUID.randomUUID()+"\"}",DevReviewFixtures.BOB).statusCode()).isEqualTo(403);
    }
    @Test void aiProposalIsScopedEditableAuditedAndIdempotent() throws Exception {
        String id = peer(false).path("assignmentId").asText();
        String manual = batch(id,DevReviewFixtures.BOB);
        org.example.gradingservice.dto.SubmitSubmissionReviewRequest proposed = json.readValue(manual,org.example.gradingservice.dto.SubmitSubmissionReviewRequest.class);
        when(gemini.generate(any())).thenReturn(proposed);
        String request = "{\"requestId\":\""+UUID.randomUUID()+"\"}";
        assertThat(post("/assignments/"+id+"/ai-proposals",request,DevReviewFixtures.BOB).statusCode()).isEqualTo(403);
        verify(gemini,never()).generate(any());
        assertThat(count("review_ai_drafts")).isZero();
        assertThat(post("/assignments/"+id+"/reviews/batch",manual,DevReviewFixtures.BOB).statusCode()).isEqualTo(201);
        JsonNode teacherAi = ok(post("/instructor/assignments/"+id+"/ai-proposals",request,DevReviewFixtures.CHARLIE));
        assertThat(ok(post("/instructor/assignments/"+id+"/ai-proposals",request,DevReviewFixtures.CHARLIE)).path("draftId")).isEqualTo(teacherAi.path("draftId"));
        verify(gemini,times(1)).generate(any());
        assertThat(count("review_ai_drafts")).isEqualTo(1);
        String approval = json.writeValueAsString(Map.of("expectedVersion",0,"reason","Checked student review with AI", "review",teacherAi.path("review"),"aiDraftId",teacherAi.path("draftId").asText()));
        assertThat(post("/instructor/assignments/"+id+"/approval",approval,DevReviewFixtures.CHARLIE).statusCode()).isEqualTo(200);
        assertThat(ok(get(received(),DevReviewFixtures.ALICE)).size()).isEqualTo(1);
    }
    @Test void invalidAiAndForeignDraftCannotSaveReviews() throws Exception {
        String id = peer(false).path("assignmentId").asText();
        String manual = batch(id,DevReviewFixtures.BOB);
        org.example.gradingservice.dto.SubmitSubmissionReviewRequest invalid = json.readValue(manual.replace("\"score\":3","\"score\":11"),org.example.gradingservice.dto.SubmitSubmissionReviewRequest.class);
        when(gemini.generate(any())).thenReturn(invalid);
        String body = json.writeValueAsString(Map.of("answers",json.readTree(manual).path("answers"),"aiDraftId",UUID.randomUUID()));
        assertThat(post("/assignments/"+id+"/reviews/batch",body,DevReviewFixtures.BOB).statusCode()).isEqualTo(403);
        assertThat(count("answer_reviews")).isZero();
        post("/assignments/"+id+"/reviews/batch",manual,DevReviewFixtures.BOB);
        assertThat(post("/instructor/assignments/"+id+"/ai-proposals","{\"requestId\":\""+UUID.randomUUID()+"\"}",DevReviewFixtures.CHARLIE).statusCode()).isIn(400,422);
        assertThat(count("review_ai_drafts")).isZero();
        assertThat(post("/instructor/assignments/"+id+"/ai-proposals","{\"requestId\":\""+UUID.randomUUID()+"\"}",DevReviewFixtures.BOB).statusCode()).isEqualTo(403);
    }
    @Test void approvalRollsBackWithItsOutboxAndCancelledWorkCannotBeApproved() throws Exception {
        String id = peer(false).path("assignmentId").asText();
        String original = batch(id,DevReviewFixtures.BOB);
        post("/assignments/"+id+"/reviews/batch",original,DevReviewFixtures.BOB);
        jdbc.execute("ALTER TABLE review_outbox_events ADD CONSTRAINT BLOCK_APPROVAL CHECK (event_type <> 'REVIEW_APPROVED')");
        try {
            assertThat(post("/instructor/assignments/"+id+"/approval",approval(id,original),DevReviewFixtures.CHARLIE).statusCode()).isEqualTo(409);
            assertThat(count("review_approvals")).isZero();
            assertThat(ok(get(received(),DevReviewFixtures.ALICE)).size()).isZero();
        } finally { jdbc.execute("ALTER TABLE review_outbox_events DROP CONSTRAINT BLOCK_APPROVAL"); }
        HttpResponse<String> cancelled = http.send(HttpRequest.newBuilder(URI.create("http://localhost:"+port+"/api/v1/answer-reviews/assessments/"+DevReviewFixtures.ASSESSMENT+"/assignments?type=PEER&expectedVersion=0"))
                .header("X-Dev-User",DevReviewFixtures.ALICE.toString()).DELETE().build(),HttpResponse.BodyHandlers.ofString());
        assertThat(cancelled.statusCode()).isEqualTo(204);
        assertThat(post("/instructor/assignments/"+id+"/approval",approval(id,original),DevReviewFixtures.CHARLIE).statusCode()).isEqualTo(409);
        assertThat(count("review_approvals")).isZero();
        assertThat(ok(get("/instructor/assignments/"+id,DevReviewFixtures.CHARLIE)).path("canApprove").asBoolean()).isFalse();
    }
    @Test void proposalReturningAfterCancellationCannotBeSavedOrUsed() throws Exception {
        String id = peer(false).path("assignmentId").asText();
        String manual = batch(id,DevReviewFixtures.BOB);
        post("/assignments/"+id+"/reviews/batch",manual,DevReviewFixtures.BOB);
        org.example.gradingservice.dto.SubmitSubmissionReviewRequest proposal = json.readValue(manual,org.example.gradingservice.dto.SubmitSubmissionReviewRequest.class);
        when(gemini.generate(any())).thenAnswer(call -> {
            jdbc.update("update review_rounds set active=false where assessment_id=?",DevReviewFixtures.ASSESSMENT);
            return proposal;
        });
        assertThat(post("/instructor/assignments/"+id+"/ai-proposals","{\"requestId\":\""+UUID.randomUUID()+"\"}",DevReviewFixtures.CHARLIE).statusCode()).isEqualTo(409);
        assertThat(count("review_ai_drafts")).isZero();
        assertThat(count("review_approvals")).isZero();
    }
    private String approval(String id,String batch) throws Exception {
        JsonNode form = ok(get("/instructor/assignments/"+id,DevReviewFixtures.CHARLIE));
        return json.writeValueAsString(Map.of("expectedVersion",form.path("managementVersion").asLong(),"reason","Checked rubric criteria", "review",json.readTree(batch)));
    }
    private void approve(String id,String batch) throws Exception {
        assertThat(post("/instructor/assignments/"+id+"/approval",approval(id,batch),DevReviewFixtures.CHARLIE).statusCode()).isEqualTo(200);
    }
    private JsonNode peer(boolean anonymous) throws Exception { return ok(post("/assignments?type=PEER", request(anonymous), DevReviewFixtures.ALICE)).path("assignments").get(0); }
    private String received() { return "/submissions/" + DevReviewFixtures.ALICE_SUBMISSION + "/received-reviews"; }
    private String request(boolean anonymous) { return json.writeValueAsString(Map.of("assessmentId", DevReviewFixtures.ASSESSMENT.toString(), "rubricId", AssessmentRubricTestServer.RUBRIC_ONE, "versionNumber", 1, "anonymous", anonymous)); }
    private String batch(String id, UUID reviewer) throws Exception {
        List<Map<String, Object>> answers = new ArrayList<>();
        for (JsonNode form : ok(get("/assignments/" + id + "/form", reviewer)).path("answers")) {
            if (form.path("reviewable").asBoolean()) answers.add(single(form));
        }
        return json.writeValueAsString(Map.of("answers", answers));
    }
    private Map<String, Object> single(JsonNode answer) {
        JsonNode form = answer.path("rubric");
        List<Map<String, Object>> criteria = new ArrayList<>();
        for (JsonNode criterion : form.path("criteria")) criteria.add(Map.of("criterionId", criterion.path("criterionId").asText(), "score", 3, "comment", "Reasoned review feedback"));
        Map<String, Object> request = new HashMap<>();
        request.put("requestId", UUID.randomUUID().toString()); request.put("answerId", form.path("answerId").asText());
        request.put("type", form.path("type").asText()); request.put("criteria", criteria);
        return request;
    }
    private long count(String table) { return jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Long.class); }
    private JsonNode ok(HttpResponse<String> response) { assertThat(response.statusCode()).withFailMessage(response.body()).isEqualTo(200); return json.readTree(response.body()); }
    private HttpResponse<String> post(String path, String body, UUID user) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/answer-reviews" + path)).header("X-Dev-User", user.toString()).header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
    }
    private HttpResponse<String> get(String path, UUID user) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/answer-reviews" + path)).header("X-Dev-User", user.toString()).GET().build(), HttpResponse.BodyHandlers.ofString());
    }
}
