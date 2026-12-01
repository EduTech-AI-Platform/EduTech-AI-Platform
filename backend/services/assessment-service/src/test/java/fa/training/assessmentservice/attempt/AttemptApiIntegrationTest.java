package fa.training.assessmentservice.attempt;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import fa.training.assessmentservice.db.PostgresIntegrationTest;
import fa.training.assessmentservice.domain.AttemptOwner;
import fa.training.assessmentservice.dto.AssessmentBankDTO;
import fa.training.assessmentservice.dto.AssessmentCategoryDTO;
import fa.training.assessmentservice.dto.AssessmentDTO;
import fa.training.assessmentservice.dto.QuestionBankDTO;
import fa.training.assessmentservice.dto.QuestionDTO;
import fa.training.assessmentservice.dto.QuestionOptionDTO;
import fa.training.assessmentservice.dto.StartedAttempt;
import fa.training.assessmentservice.enums.AssessmentType;
import fa.training.assessmentservice.enums.QuestionEnums.Difficulty;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionStatus;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.enums.QuestionEnums.QuizType;
import fa.training.assessmentservice.exception.AssessmentConflictException;
import fa.training.assessmentservice.exception.ResourceNotFoundException;
import fa.training.assessmentservice.repository.AssessmentAttemptRepository;
import fa.training.assessmentservice.security.ActorAuthentication;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.service.AssessmentCategoryService;
import fa.training.assessmentservice.service.AssessmentService;
import fa.training.assessmentservice.service.AttemptService;
import fa.training.assessmentservice.service.BankQuestionService;
import fa.training.assessmentservice.service.QuestionBankService;
import fa.training.assessmentservice.support.FixedClockConfig;
import fa.training.assessmentservice.support.GuestFixtures;
import fa.training.assessmentservice.support.MutableClock;
import fa.training.assessmentservice.support.TestActors;
import fa.training.exam.contract.attempt.v1.Attempt;
import fa.training.exam.contract.attempt.v1.AttemptInternalServiceGrpc;
import fa.training.exam.contract.attempt.v1.AttemptStatus;
import fa.training.exam.contract.attempt.v1.GetAttemptRequest;
import io.grpc.Metadata;
import io.grpc.Status;
import io.grpc.StatusRuntimeException;
import io.grpc.health.v1.HealthCheckRequest;
import io.grpc.health.v1.HealthCheckResponse;
import io.grpc.health.v1.HealthGrpc;
import io.grpc.stub.MetadataUtils;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.grpc.test.autoconfigure.LocalGrpcServerPort;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.grpc.client.GrpcChannelFactory;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.test.context.TestSecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import javax.sql.DataSource;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static fa.training.assessmentservice.support.FixedClockConfig.START;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Import(FixedClockConfig.class)
class AttemptApiIntegrationTest extends PostgresIntegrationTest {

    private static final String INTERNAL_TOKEN = "test-internal-token";
    private static final long STUDENT = 2L;
    private static final long OTHER_STUDENT = 5L;
    private static final long TEACHER = 3L;

    @LocalGrpcServerPort
    int grpcPort;
    @Autowired
    GrpcChannelFactory channels;
    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;
    @Autowired
    MutableClock clock;
    @Autowired
    AttemptService attempts;
    @Autowired
    AssessmentAttemptRepository attemptRepository;
    @Autowired
    AssessmentCategoryService categories;
    @Autowired
    QuestionBankService banks;
    @Autowired
    BankQuestionService questions;
    @Autowired
    AssessmentService assessments;
    @Autowired
    DataSource dataSource;

    @BeforeEach
    void rewindClock() {
        clock.advance(Duration.between(clock.instant(), START));
    }

    @AfterEach
    void signOut() {
        SecurityContextHolder.clearContext();
        TestSecurityContextHolder.clearContext();
    }

    @Test
    void startReturnsTheQuestionsWithoutAnyAnswerKey() throws Exception {
        UUID assessmentId = publishedAssessment(2, 30, null, null);

        MvcResult result = mvc.perform(post("/api/v1/assessment/{id}/attempts", assessmentId).with(asStudent(STUDENT)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.attemptNumber").value(1))
                .andExpect(jsonPath("$.remainingSeconds").value(30 * 60))
                .andExpect(jsonPath("$.questions.length()").value(3))
                .andReturn();

        String body = result.getResponse().getContentAsString();
        assertFalse(body.contains("\"isCorrect\""), body);
        assertFalse(body.contains("\"correct\""), body);
        assertFalse(body.contains("\"explanation\""), body);
        assertFalse(body.contains("\"answer\":"), body);
        JsonNode attempt = json.readTree(body);
        assertEquals(START.plus(Duration.ofMinutes(30)), Instant.parse(attempt.get("deadlineAt").asText()));
    }

    @Test
    void startingAgainResumesTheSameAttempt() throws Exception {
        UUID assessmentId = publishedAssessment(2, 30, null, null);
        String first = startAs(STUDENT, assessmentId).get("id").asText();

        mvc.perform(post("/api/v1/assessment/{id}/attempts", assessmentId).with(asStudent(STUDENT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(first));

        assertEquals(1, attemptRepository.countByAssessment_IdAndOwnerKey(assessmentId, userKey(STUDENT)));
    }

    @Test
    void deadlineUsesAssessmentDuration() throws Exception {
        UUID assessmentId = publishedAssessment(1, 60, null, START.plus(Duration.ofMinutes(10)));

        JsonNode attempt = startAs(STUDENT, assessmentId);

        assertEquals(START.plus(Duration.ofMinutes(60)), Instant.parse(attempt.get("deadlineAt").asText()));
        assertEquals(3600, attempt.get("remainingSeconds").asLong());
    }

    @Test
    void assessmentWindowDoesNotBlockAttemptsAndAttemptLimitIsEnforced() throws Exception {
        UUID assessmentId = publishedAssessment(1, 30,
                START.plus(Duration.ofHours(1)), START.minus(Duration.ofMinutes(1)));
        String attemptId = startAs(STUDENT, assessmentId).get("id").asText();
        mvc.perform(post("/api/v1/attempts/{id}/submit", attemptId).with(asStudent(STUDENT))).andExpect(status().isOk());
        mvc.perform(post("/api/v1/assessment/{id}/attempts", assessmentId).with(asStudent(STUDENT)))
                .andExpect(status().isConflict());
    }

    @Test
    void draftOrUnknownAssessmentIsNotFound() throws Exception {
        mvc.perform(post("/api/v1/assessment/{id}/attempts", UUID.randomUUID()).with(asStudent(STUDENT)))
                .andExpect(status().isNotFound());
    }

    @Test
    void savedAnswersComeBackOnResumeAndSubmitIsIdempotent() throws Exception {
        UUID assessmentId = publishedAssessment(1, 30, null, null);
        JsonNode attempt = startAs(STUDENT, assessmentId);
        String id = attempt.get("id").asText();
        UUID single = questionId(attempt, QuizType.SINGLE_CHOICE);
        UUID chosen = optionIds(attempt, QuizType.SINGLE_CHOICE).get(1);

        mvc.perform(put("/api/v1/attempts/{id}/answers", id).with(asStudent(STUDENT))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(answers(answer(single, List.of(chosen), null))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answeredCount").value(1));

        clock.advance(Duration.ofMinutes(5));
        mvc.perform(get("/api/v1/attempts/{id}", id).with(asStudent(STUDENT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answers.length()").value(1))
                .andExpect(jsonPath("$.answers[0].selectedOptionIds[0]").value(chosen.toString()))
                .andExpect(jsonPath("$.remainingSeconds").value(25 * 60));

        mvc.perform(post("/api/v1/attempts/{id}/submit", id).with(asStudent(STUDENT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SUBMITTED"))
                .andExpect(jsonPath("$.submitReason").value("USER"))
                .andExpect(jsonPath("$.remainingSeconds").value(0));
        mvc.perform(post("/api/v1/attempts/{id}/submit", id).with(asStudent(STUDENT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SUBMITTED"));

        mvc.perform(put("/api/v1/attempts/{id}/answers", id).with(asStudent(STUDENT))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(answers(answer(single, List.of(), null))))
                .andExpect(status().isConflict());
    }

    @Test
    void clearingAnAnswerRemovesIt() throws Exception {
        UUID assessmentId = publishedAssessment(1, 30, null, null);
        JsonNode attempt = startAs(STUDENT, assessmentId);
        String id = attempt.get("id").asText();
        UUID single = questionId(attempt, QuizType.SINGLE_CHOICE);

        mvc.perform(put("/api/v1/attempts/{id}/answers", id).with(asStudent(STUDENT))
                .contentType(MediaType.APPLICATION_JSON)
                .content(answers(answer(single, List.of(optionIds(attempt, QuizType.SINGLE_CHOICE).get(0)), null)))).andExpect(status().isOk());
        mvc.perform(put("/api/v1/attempts/{id}/answers", id).with(asStudent(STUDENT))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(answers(answer(single, List.of(), null))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answeredCount").value(0));
    }

    @Test
    void malformedAnswersAreRejectedWithFieldErrors() throws Exception {
        UUID assessmentId = publishedAssessment(1, 30, null, null);
        JsonNode attempt = startAs(STUDENT, assessmentId);
        String id = attempt.get("id").asText();
        UUID single = questionId(attempt, QuizType.SINGLE_CHOICE);
        UUID multiple = questionId(attempt, QuizType.MULTIPLE_CHOICE);
        List<UUID> singleOptions = optionIds(attempt, QuizType.SINGLE_CHOICE);
        List<UUID> multipleOptions = optionIds(attempt, QuizType.MULTIPLE_CHOICE);

        // two options on a single-choice question
        expect422(id, answers(answer(single, List.of(singleOptions.get(0), singleOptions.get(1)), null)), "answers[0].selectedOptionIds");
        // an option that belongs to another question
        expect422(id, answers(answer(single, List.of(multipleOptions.get(0)), null)), "answers[0].selectedOptionIds");
        // text on a choice question
        expect422(id, answers(answer(multiple, List.of(), "free text")), "answers[0].text");
        // a question outside this assessment
        expect422(id, answers(answer(UUID.randomUUID(), List.of(), null)), "answers[0].questionId");
        // the same question twice
        expect422(id, answers(answer(single, List.of(), null), answer(single, List.of(), null)), "answers[1].questionId");
    }

    @Test
    void anotherUsersAttemptIsNotFound() throws Exception {
        UUID assessmentId = publishedAssessment(1, 30, null, null);
        String id = startAs(STUDENT, assessmentId).get("id").asText();

        mvc.perform(get("/api/v1/attempts/{id}", id).with(asStudent(OTHER_STUDENT))).andExpect(status().isNotFound());
        mvc.perform(post("/api/v1/attempts/{id}/submit", id).with(asStudent(OTHER_STUDENT))).andExpect(status().isNotFound());
    }

    @Test
    void autosaveAfterTheDeadlineIsRefusedAndTheAttemptIsClosedForGood() throws Exception {
        UUID assessmentId = publishedAssessment(2, 30, null, null);
        JsonNode attempt = startAs(STUDENT, assessmentId);
        String id = attempt.get("id").asText();
        UUID single = questionId(attempt, QuizType.SINGLE_CHOICE);
        clock.advance(Duration.ofMinutes(31));

        mvc.perform(put("/api/v1/attempts/{id}/answers", id).with(asStudent(STUDENT))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(answers(answer(single, List.of(optionIds(attempt, QuizType.SINGLE_CHOICE).get(0)), null))))
                .andExpect(status().isConflict());

        mvc.perform(get("/api/v1/attempts/{id}", id).with(asStudent(STUDENT)))
                .andExpect(jsonPath("$.status").value("SUBMITTED"))
                .andExpect(jsonPath("$.submitReason").value("TIMEOUT"))
                .andExpect(jsonPath("$.submittedAt").value(START.plus(Duration.ofMinutes(30)).toString()))
                .andExpect(jsonPath("$.answers.length()").value(0));

        mvc.perform(post("/api/v1/assessment/{id}/attempts", assessmentId).with(asStudent(STUDENT)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.attemptNumber").value(2));
    }

    @Test
    void submitWithinTheGracePeriodKeepsTheFinalAnswersButLaterOnesAreIgnored() throws Exception {
        UUID assessmentId = publishedAssessment(2, 30, null, null);
        JsonNode first = startAs(STUDENT, assessmentId);
        UUID single = questionId(first, QuizType.SINGLE_CHOICE);
        UUID option = optionIds(first, QuizType.SINGLE_CHOICE).get(0);
        clock.advance(Duration.ofMinutes(30).plusSeconds(3));

        mvc.perform(post("/api/v1/attempts/{id}/submit", first.get("id").asText()).with(asStudent(STUDENT))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(answers(answer(single, List.of(option), null))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.submitReason").value("TIMEOUT"))
                .andExpect(jsonPath("$.answers.length()").value(1));

        JsonNode second = startAs(STUDENT, assessmentId);
        clock.advance(Duration.ofMinutes(30).plusSeconds(30));
        mvc.perform(post("/api/v1/attempts/{id}/submit", second.get("id").asText()).with(asStudent(STUDENT))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(answers(answer(single, List.of(option), null))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answers.length()").value(0));
    }

    @Test
    void sweeperClosesAttemptsNobodyTouchedAgain() throws Exception {
        UUID assessmentId = publishedAssessment(1, 30, null, null);
        UUID attemptId = UUID.fromString(startAs(STUDENT, assessmentId).get("id").asText());
        clock.advance(Duration.ofHours(1));

        assertTrue(attempts.finalizeExpired() >= 1);

        assertEquals(fa.training.assessmentservice.enums.AttemptStatus.SUBMITTED,
                attemptRepository.findById(attemptId).orElseThrow().getStatus());
        assertEquals(0, attempts.finalizeExpired());
    }

    @Test
    void mineReportsUsedAndRemainingAttempts() throws Exception {
        UUID assessmentId = publishedAssessment(3, 30, null, null);
        startAs(STUDENT, assessmentId);

        mvc.perform(get("/api/v1/assessment/{id}/attempts/mine", assessmentId).with(asStudent(STUDENT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.maxAttempts").value(3))
                .andExpect(jsonPath("$.used").value(1))
                .andExpect(jsonPath("$.remaining").value(2))
                .andExpect(jsonPath("$.attempts[0].status").value("IN_PROGRESS"));
    }

    @Test
    void simultaneousStartsCreateExactlyOneAttempt() throws Exception {
        UUID assessmentId = publishedAssessment(3, 30, null, null);
        CurrentActor student = TestActors.actorOf(TestActors.student(STUDENT));
        int callers = 8;
        ExecutorService pool = Executors.newFixedThreadPool(callers);
        CountDownLatch ready = new CountDownLatch(callers);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<StartedAttempt>> results = new ArrayList<>();
        for (int i = 0; i < callers; i++) {
            results.add(pool.submit(() -> {
                ready.countDown();
                go.await();
                return attempts.start(student, assessmentId);
            }));
        }
        ready.await();
        go.countDown();

        List<StartedAttempt> started = new ArrayList<>();
        for (Future<StartedAttempt> result : results) {
            started.add(result.get());
        }
        pool.shutdown();

        assertEquals(1, started.stream().filter(StartedAttempt::created).count());
        assertEquals(1, started.stream().map(s -> s.attempt().id()).distinct().count());
        assertEquals(1, attemptRepository.countByAssessment_IdAndOwnerKey(assessmentId, userKey(STUDENT)));
    }

    @Test
    void limitHoldsWhenSeveralStartsRaceAfterSubmission() throws Exception {
        UUID assessmentId = publishedAssessment(1, 30, null, null);
        String id = startAs(STUDENT, assessmentId).get("id").asText();
        mvc.perform(post("/api/v1/attempts/{id}/submit", id).with(asStudent(STUDENT))).andExpect(status().isOk());

        CurrentActor student = TestActors.actorOf(TestActors.student(STUDENT));
        assertThrows(AssessmentConflictException.class, () -> attempts.start(student, assessmentId));
        assertEquals(1, attemptRepository.countByAssessment_IdAndOwnerKey(assessmentId, userKey(STUDENT)));
    }

    @Test
    void publishedAssessmentWithAttemptsCannotBeDeleted() throws Exception {
        UUID assessmentId = publishedAssessment(1, 30, null, null);
        startAs(STUDENT, assessmentId);

        SecurityContextHolder.getContext().setAuthentication(TestActors.teacher(TEACHER));
        assertThrows(AssessmentConflictException.class, () -> assessments.delete(assessmentId));
        assertEquals(1, attemptRepository.countByAssessment_IdAndOwnerKey(assessmentId, userKey(STUDENT)));
    }

    @Test
    void aUserWithoutTheTakePermissionCannotStartOrListAttempts() throws Exception {
        UUID assessmentId = publishedAssessment(1, 30, null, null);
        RequestPostProcessor reader = authentication(TestActors.user(STUDENT, "STUDENT", Set.of(TestActors.READ)));

        mvc.perform(post("/api/v1/assessment/{id}/attempts", assessmentId).with(reader)).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/assessment/{id}/attempts/mine", assessmentId).with(reader)).andExpect(status().isForbidden());
    }

    @Test
    void aGuestCanTakeTheAssessmentTheirInvitationIsScopedTo() throws Exception {
        UUID assessmentId = publishedAssessment(1, 30, null, null);
        UUID participant = UUID.randomUUID();

        MvcResult started = mvc.perform(post("/api/v1/assessment/{id}/attempts", assessmentId).with(asGuest(participant, assessmentId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.attemptNumber").value(1))
                .andReturn();
        JsonNode attempt = json.readTree(started.getResponse().getContentAsString());
        String id = attempt.get("id").asText();

        mvc.perform(post("/api/v1/assessment/{id}/attempts", assessmentId).with(asGuest(participant, assessmentId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id));
        mvc.perform(put("/api/v1/attempts/{id}/answers", id).with(asGuest(participant, assessmentId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(answers(answer(questionId(attempt, QuizType.SINGLE_CHOICE),
                                List.of(optionIds(attempt, QuizType.SINGLE_CHOICE).get(0)), null))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answeredCount").value(1));
        mvc.perform(post("/api/v1/attempts/{id}/submit", id).with(asGuest(participant, assessmentId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.submitReason").value("USER"));

        mvc.perform(post("/api/v1/assessment/{id}/attempts", assessmentId).with(asGuest(participant, assessmentId)))
                .andExpect(status().isConflict());
        mvc.perform(get("/api/v1/assessment/{id}/attempts/mine", assessmentId).with(asGuest(participant, assessmentId)))
                .andExpect(jsonPath("$.used").value(1))
                .andExpect(jsonPath("$.remaining").value(0));
    }

    @Test
    void usersAndGuestsKeepSeparateAttemptsOnTheSameAssessment() throws Exception {
        UUID assessmentId = publishedAssessment(1, 30, null, null);
        UUID firstGuest = UUID.randomUUID();
        UUID secondGuest = UUID.randomUUID();

        String student = startAs(STUDENT, assessmentId).get("id").asText();
        String guestOne = startAsGuest(firstGuest, assessmentId).get("id").asText();
        String guestTwo = startAsGuest(secondGuest, assessmentId).get("id").asText();

        assertEquals(3, Set.of(student, guestOne, guestTwo).size());
        assertEquals(1, attemptRepository.countByAssessment_IdAndOwnerKey(assessmentId, userKey(STUDENT)));
        assertEquals(1, attemptRepository.countByAssessment_IdAndOwnerKey(assessmentId, new AttemptOwner.Guest(firstGuest).key()));
        // nobody can read an attempt that belongs to someone else
        mvc.perform(get("/api/v1/attempts/{id}", student).with(asGuest(firstGuest, assessmentId))).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/attempts/{id}", guestOne).with(asStudent(STUDENT))).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/attempts/{id}", guestOne).with(asGuest(secondGuest, assessmentId))).andExpect(status().isNotFound());
        mvc.perform(post("/api/v1/attempts/{id}/submit", guestTwo).with(asGuest(firstGuest, assessmentId))).andExpect(status().isNotFound());
    }

    @Test
    void aGuestTokenIsRefusedForAnyOtherAssessment() throws Exception {
        UUID invited = publishedAssessment(1, 30, null, null);
        UUID other = publishedAssessment(1, 30, null, null);
        UUID participant = UUID.randomUUID();

        mvc.perform(post("/api/v1/assessment/{id}/attempts", other).with(asGuest(participant, invited)))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/assessment/{id}/attempts/mine", other).with(asGuest(participant, invited)))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/assessment/{id}/attempts", invited).with(asGuest(participant, null)))
                .andExpect(status().isForbidden());
    }

    @Test
    void aTokenThatDoesNotIdentifyExactlyOnePersonIsRefused() throws Exception {
        UUID assessmentId = publishedAssessment(1, 30, null, null);
        RequestPostProcessor both = authentication(TestActors.build(
                STUDENT, UUID.randomUUID(), assessmentId, Set.of("STUDENT"), Set.of(TestActors.TAKE)));
        RequestPostProcessor neither = authentication(TestActors.build(
                null, null, assessmentId, Set.of("STUDENT"), Set.of(TestActors.TAKE)));

        mvc.perform(post("/api/v1/assessment/{id}/attempts", assessmentId).with(both)).andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/assessment/{id}/attempts", assessmentId).with(neither)).andExpect(status().isForbidden());
    }

    @Test
    void guestsCannotReachAuthoringEndpoints() throws Exception {
        UUID assessmentId = publishedAssessment(1, 30, null, null);
        RequestPostProcessor guest = asGuest(UUID.randomUUID(), assessmentId);

        mvc.perform(get("/api/v1/questions").with(guest)).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/assessment/{id}", assessmentId).with(guest)).andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/assessment/{id}/publish", assessmentId).with(guest)).andExpect(status().isForbidden());
    }

    @Test
    void theDatabaseRefusesAnAttemptWithoutExactlyOneConsistentOwner() throws Exception {
        UUID assessmentId = publishedAssessment(1, 30, null, null);
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        String insert = """
                insert into assessment_attempts (id, is_active, created_at, updated_at, lock_version, assessment_id,
                    user_id, participant_id, owner_key, attempt_number, status, started_at, deadline_at)
                values (?, true, now(), now(), 0, ?, ?, ?, ?, 1, 'IN_PROGRESS', now(), now() + interval '30 minutes')
                """;
        UUID guest = UUID.randomUUID();

        assertThrows(DataIntegrityViolationException.class,
                () -> jdbc.update(insert, UUID.randomUUID(), assessmentId, 9L, guest, "u:9"));
        assertThrows(DataIntegrityViolationException.class,
                () -> jdbc.update(insert, UUID.randomUUID(), assessmentId, null, null, "u:9"));
        assertThrows(DataIntegrityViolationException.class,
                () -> jdbc.update(insert, UUID.randomUUID(), assessmentId, 9L, null, "u:10"));

        assertEquals(1, jdbc.update(insert, UUID.randomUUID(), assessmentId, 9L, null, "u:9"));
        // the same assessment may have a guest attempt in progress next to the user's one, but not a second one for the user
        assertEquals(1, jdbc.update(insert, UUID.randomUUID(), assessmentId, null, guest, "g:" + guest));
        assertThrows(DataIntegrityViolationException.class,
                () -> jdbc.update(insert, UUID.randomUUID(), assessmentId, 9L, null, "u:9"));
    }

    @Test
    void internalAttemptInfoNeedsTheServiceToken() throws Exception {
        UUID assessmentId = publishedAssessment(1, 30, null, null);
        String id = startAs(STUDENT, assessmentId).get("id").asText();

        // missing, empty, wrong and almost-right tokens are all refused
        for (String token : new String[]{null, "", "wrong", INTERNAL_TOKEN + "x", INTERNAL_TOKEN.substring(1)}) {
            assertEquals(Status.Code.UNAUTHENTICATED, failure(() -> stub(token).getAttempt(request(id))).getCode(),
                    "token: " + token);
        }

        Attempt attempt = stub(INTERNAL_TOKEN).getAttempt(request(id)).getAttempt();
        assertEquals(id, attempt.getId());
        assertEquals(assessmentId.toString(), attempt.getAssessmentId());
        assertEquals(STUDENT, attempt.getUserId());
        assertEquals("", attempt.getParticipantId());
        assertEquals(AttemptStatus.ATTEMPT_STATUS_IN_PROGRESS, attempt.getStatus());
        assertEquals(START.getEpochSecond(), attempt.getStartedAt().getSeconds());
        assertEquals(START.plus(Duration.ofMinutes(30)).getEpochSecond(), attempt.getDeadlineAt().getSeconds());
        assertFalse(attempt.hasSubmittedAt());
    }

    @Test
    void internalAttemptInfoOfAGuestAttemptNamesTheParticipant() throws Exception {
        UUID assessmentId = publishedAssessment(1, 30, null, null);
        UUID participant = UUID.randomUUID();
        String id = startAsGuest(participant, assessmentId).get("id").asText();

        Attempt attempt = stub(INTERNAL_TOKEN).getAttempt(request(id)).getAttempt();

        assertEquals(participant.toString(), attempt.getParticipantId());
        assertEquals(0L, attempt.getUserId());
    }

    @Test
    void internalAttemptInfoReportsTimeoutWithoutChangingTheAttempt() throws Exception {
        UUID assessmentId = publishedAssessment(1, 30, null, null);
        UUID id = UUID.fromString(startAs(STUDENT, assessmentId).get("id").asText());
        clock.advance(Duration.ofMinutes(31));

        Attempt attempt = stub(INTERNAL_TOKEN).getAttempt(request(id.toString())).getAttempt();

        assertEquals(AttemptStatus.ATTEMPT_STATUS_SUBMITTED, attempt.getStatus());
        assertEquals(START.plus(Duration.ofMinutes(30)).getEpochSecond(), attempt.getSubmittedAt().getSeconds());
        assertEquals(fa.training.assessmentservice.enums.AttemptStatus.IN_PROGRESS,
                attemptRepository.findById(id).orElseThrow().getStatus());
    }

    @Test
    void internalAttemptInfoRejectsUnknownAndMalformedIds() {
        assertEquals(Status.Code.NOT_FOUND,
                failure(() -> stub(INTERNAL_TOKEN).getAttempt(request(UUID.randomUUID().toString()))).getCode());
        assertEquals(Status.Code.INVALID_ARGUMENT,
                failure(() -> stub(INTERNAL_TOKEN).getAttempt(request("not-a-uuid"))).getCode());
    }

    @Test
    void healthCheckStaysOpenForProbes() {
        var health = HealthGrpc.newBlockingStub(channels.createChannel("localhost:" + grpcPort));

        assertEquals(HealthCheckResponse.ServingStatus.SERVING,
                health.check(HealthCheckRequest.getDefaultInstance()).getStatus());
    }

    @Test
    void monitoringServiceClientCanReadTheAttemptOverGrpc() throws Exception {
        UUID assessmentId = publishedAssessment(1, 30, null, null);
        UUID id = UUID.fromString(startAs(STUDENT, assessmentId).get("id").asText());
        MonitoringStyleClient client = new MonitoringStyleClient(channels, "localhost:" + grpcPort, INTERNAL_TOKEN);

        MonitoringStyleClient.AttemptInfo info = client.getAttempt(id);

        assertEquals(new MonitoringStyleClient.AttemptInfo(id, assessmentId, "IN_PROGRESS"), info);
        assertThrows(ResourceNotFoundException.class, () -> client.getAttempt(UUID.randomUUID()));
    }

    static class MonitoringStyleClient {

        record AttemptInfo(UUID id, UUID assessmentId, String status) {
        }

        private static final Metadata.Key<String> TOKEN =
                Metadata.Key.of("x-internal-token", Metadata.ASCII_STRING_MARSHALLER);

        private final AttemptInternalServiceGrpc.AttemptInternalServiceBlockingStub stub;

        MonitoringStyleClient(GrpcChannelFactory channels, String address, String token) {
            Metadata headers = new Metadata();
            headers.put(TOKEN, token);
            this.stub = AttemptInternalServiceGrpc.newBlockingStub(channels.createChannel(address))
                    .withInterceptors(MetadataUtils.newAttachHeadersInterceptor(headers));
        }

        AttemptInfo getAttempt(UUID attemptId) {
            try {
                Attempt attempt = stub.withDeadlineAfter(3, TimeUnit.SECONDS)
                        .getAttempt(GetAttemptRequest.newBuilder().setAttemptId(attemptId.toString()).build())
                        .getAttempt();
                String status = attempt.getStatus() == AttemptStatus.ATTEMPT_STATUS_IN_PROGRESS ? "IN_PROGRESS" : "SUBMITTED";
                return new AttemptInfo(UUID.fromString(attempt.getId()), UUID.fromString(attempt.getAssessmentId()), status);
            } catch (StatusRuntimeException ex) {
                if (ex.getStatus().getCode() == Status.Code.NOT_FOUND) {
                    throw new ResourceNotFoundException("Attempt not found");
                }
                throw ex;
            }
        }
    }

    private AttemptInternalServiceGrpc.AttemptInternalServiceBlockingStub stub(String token) {
        var stub = AttemptInternalServiceGrpc.newBlockingStub(channels.createChannel("localhost:" + grpcPort));
        if (token == null) {
            return stub;
        }
        Metadata headers = new Metadata();
        headers.put(Metadata.Key.of("x-internal-token", Metadata.ASCII_STRING_MARSHALLER), token);
        return stub.withInterceptors(MetadataUtils.newAttachHeadersInterceptor(headers));
    }

    private static GetAttemptRequest request(String attemptId) {
        return GetAttemptRequest.newBuilder().setAttemptId(attemptId).build();
    }

    private static Status failure(Runnable call) {
        StatusRuntimeException error = assertThrows(StatusRuntimeException.class, call::run);
        return error.getStatus();
    }

    private UUID publishedAssessment(int maxAttempts, int durationMinutes, Instant ignoredOpenWindow, Instant ignoredCloseWindow) {
        SecurityContextHolder.getContext().setAuthentication(TestActors.teacher(TEACHER));
        AssessmentCategoryDTO category = new AssessmentCategoryDTO();
        category.setCode("cat-" + UUID.randomUUID());
        category.setName("Category");
        category = categories.create(category);

        QuestionBankDTO bank = new QuestionBankDTO();
        bank.setName("Bank " + UUID.randomUUID());
        bank = banks.create(bank);

        activeQuestion(bank.getId(), QuizType.SINGLE_CHOICE, "Which keyword declares a constant in Java?",
                List.of(option("final", true), option("const", false), option("static", false), option("var", false)));
        activeQuestion(bank.getId(), QuizType.MULTIPLE_CHOICE, "Which of these are primitive types?",
                List.of(option("int", true), option("boolean", true), option("String", false)));
        activeQuestion(bank.getId(), QuizType.TRUE_FALSE, "A Java interface can have default methods.",
                List.of(option("True", true), option("False", false)));

        AssessmentBankDTO allocation = new AssessmentBankDTO();
        allocation.setBankId(bank.getId());
        allocation.setQuestionCount(3);
        AssessmentDTO request = new AssessmentDTO();
        request.setTitle("Java basics " + UUID.randomUUID());
        request.setCategoryId(category.getId());
        request.setType(AssessmentType.QUIZ);
        request.setDurationMinutes(durationMinutes);
        request.setMaxAttempts(maxAttempts);
        request.setQuestionCount(3);
        request.setEasyCount(3);
        request.setMediumCount(0);
        request.setHardCount(0);
        request.setBanks(List.of(allocation));
        AssessmentDTO created = assessments.create(request);
        UUID id = assessments.publish(created.getId()).getId();
        SecurityContextHolder.clearContext();
        return id;
    }

    private UUID activeQuestion(UUID bankId, QuizType quizType, String content, List<QuestionOptionDTO> options) {
        QuestionDTO dto = new QuestionDTO();
        dto.setBankId(bankId);
        dto.setType(QuestionType.QUIZ);
        dto.setQuizType(quizType);
        dto.setDifficulty(Difficulty.EASY);
        dto.setContent(content);
        dto.setPoints(BigDecimal.ONE);
        dto.setEstimatedDurationSeconds(60);
        dto.setOptions(options);
        QuestionDTO created = questions.create(dto);
        assertEquals(QuestionStatus.ACTIVE, created.getStatus());
        return created.getId();
    }

    private static QuestionOptionDTO option(String content, boolean correct) {
        QuestionOptionDTO option = new QuestionOptionDTO();
        option.setContent(content);
        option.setIsCorrect(correct);
        return option;
    }


    private JsonNode startAs(long userId, UUID assessmentId) throws Exception {
        MvcResult result = mvc.perform(post("/api/v1/assessment/{id}/attempts", assessmentId).with(asStudent(userId)))
                .andExpect(status().is2xxSuccessful())
                .andReturn();
        return json.readTree(result.getResponse().getContentAsString());
    }

    private JsonNode startAsGuest(UUID participantId, UUID assessmentId) throws Exception {
        MvcResult result = mvc.perform(post("/api/v1/assessment/{id}/attempts", assessmentId)
                        .with(asGuest(participantId, assessmentId)))
                .andExpect(status().is2xxSuccessful())
                .andReturn();
        return json.readTree(result.getResponse().getContentAsString());
    }

    private void expect422(String attemptId, String body, String field) throws Exception {
        mvc.perform(put("/api/v1/attempts/{id}/answers", attemptId).with(asStudent(STUDENT))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors['" + field + "'][0]").exists());
    }

    private JsonNode question(JsonNode attempt, QuizType quizType) {
        for (JsonNode question : attempt.get("questions")) {
            if (quizType.name().equals(question.get("quizType").asText())) {
                return question;
            }
        }
        throw new AssertionError("No " + quizType + " question in " + attempt);
    }

    private UUID questionId(JsonNode attempt, QuizType quizType) {
        return UUID.fromString(question(attempt, quizType).get("id").asText());
    }

    private List<UUID> optionIds(JsonNode attempt, QuizType quizType) {
        List<UUID> ids = new ArrayList<>();
        question(attempt, quizType).get("options").forEach(option -> ids.add(UUID.fromString(option.get("id").asText())));
        return ids;
    }

    private String answers(String... items) {
        return "{\"answers\":[" + String.join(",", items) + "]}";
    }

    private String answer(UUID questionId, List<UUID> options, String text) {
        String optionJson = options.stream().map(id -> "\"" + id + "\"").reduce((a, b) -> a + "," + b).orElse("");
        return "{\"questionId\":\"" + questionId + "\",\"selectedOptionIds\":[" + optionJson + "],\"text\":"
                + (text == null ? "null" : "\"" + text + "\"") + "}";
    }

    private static String userKey(long userId) {
        return new AttemptOwner.User(userId).key();
    }

    private RequestPostProcessor asStudent(long userId) {
        return authentication(TestActors.student(userId));
    }

    private RequestPostProcessor asGuest(UUID participantId, UUID assessmentId) {
        if (assessmentId != null) {
            new GuestFixtures(new JdbcTemplate(dataSource)).invite(participantId, assessmentId);
        }
        ActorAuthentication guest = TestActors.guest(participantId, assessmentId);
        return authentication(guest);
    }
}
