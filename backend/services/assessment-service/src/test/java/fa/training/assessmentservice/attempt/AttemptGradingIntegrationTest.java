package fa.training.assessmentservice.attempt;

import fa.training.assessmentservice.db.PostgresIntegrationTest;
import fa.training.assessmentservice.domain.AttemptGradingOutbox;
import fa.training.assessmentservice.dto.AssessmentBankDTO;
import fa.training.assessmentservice.dto.AssessmentCategoryDTO;
import fa.training.assessmentservice.dto.AssessmentDTO;
import fa.training.assessmentservice.dto.AttemptDTO;
import fa.training.assessmentservice.dto.QuestionBankDTO;
import fa.training.assessmentservice.dto.QuestionDTO;
import fa.training.assessmentservice.dto.QuestionOptionDTO;
import fa.training.assessmentservice.dto.request.SaveAnswersRequest;
import fa.training.assessmentservice.dto.request.SaveAnswersRequest.AnswerInput;
import fa.training.assessmentservice.enums.AssessmentType;
import fa.training.assessmentservice.enums.GradingDispatchStatus;
import fa.training.assessmentservice.enums.QuestionEnums.Difficulty;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionStatus;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.enums.QuestionEnums.QuizType;
import fa.training.assessmentservice.exception.AssessmentConflictException;
import fa.training.assessmentservice.repository.AttemptGradingOutboxRepository;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.service.AssessmentCategoryService;
import fa.training.assessmentservice.service.AssessmentService;
import fa.training.assessmentservice.service.AttemptGradingDispatch;
import fa.training.assessmentservice.service.AttemptService;
import fa.training.assessmentservice.service.BankQuestionService;
import fa.training.assessmentservice.service.QuestionBankService;
import fa.training.assessmentservice.support.FakeGradingServer;
import fa.training.assessmentservice.support.FixedClockConfig;
import fa.training.assessmentservice.support.GuestFixtures;
import fa.training.assessmentservice.support.MutableClock;
import fa.training.assessmentservice.support.TestActors;
import fa.training.exam.contract.grading.v1.GradeAttemptRequest;
import fa.training.exam.contract.grading.v1.QuestionKind;
import fa.training.exam.contract.grading.v1.QuestionToGrade;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import static fa.training.assessmentservice.support.FixedClockConfig.START;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
@Import(FixedClockConfig.class)
class AttemptGradingIntegrationTest extends PostgresIntegrationTest {
    private static final String GRADING_TOKEN = "grading-test-token";
    private static final FakeGradingServer GRADING = FakeGradingServer.start(GRADING_TOKEN);
    private static final long STUDENT = 31L;
    private static final long TEACHER = 3L;

    @DynamicPropertySource
    static void grading(DynamicPropertyRegistry registry) {
        registry.add("app.grading.address", () -> "localhost:" + GRADING.port());
        registry.add("app.grading.token", () -> GRADING_TOKEN);
    }

    @Autowired
    MutableClock clock;
    @Autowired
    JdbcTemplate jdbc;
    @Autowired
    AttemptService attempts;
    @Autowired
    AttemptGradingDispatch dispatch;
    @Autowired
    AttemptGradingOutboxRepository outbox;
    @Autowired
    AssessmentCategoryService categories;
    @Autowired
    QuestionBankService banks;
    @Autowired
    BankQuestionService questions;
    @Autowired
    AssessmentService assessments;

    @BeforeEach
    void reset() {
        clock.advance(Duration.between(clock.instant(), START));
        GRADING.reset();
    }

    @AfterEach
    void signOut() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void finalizingAnAttemptQueuesItForGradingExactlyOnce() {
        UUID assessmentId = publishedAssessment(1, 30);
        CurrentActor student = student(STUDENT);
        AttemptDTO attempt = attempts.start(student, assessmentId).attempt();
        assertTrue(outbox.findById(attempt.id()).isEmpty());

        attempts.submit(student, attempt.id(), null);
        attempts.submit(student, attempt.id(), null);

        AttemptGradingOutbox row = outbox.findById(attempt.id()).orElseThrow();
        assertEquals(GradingDispatchStatus.PENDING, row.getStatus());
        assertEquals(0, row.getAttempts());
        assertEquals(START, row.getCreatedAt());
        assertEquals(START, row.getNextAttemptAt());
    }

    @Test
    void everyWayAnAttemptCanTimeOutQueuesItToo() {
        UUID assessmentId = publishedAssessment(3, 30);
        AttemptDTO viewed = attempts.start(student(41), assessmentId).attempt();
        AttemptDTO autosaved = attempts.start(student(42), assessmentId).attempt();
        AttemptDTO swept = attempts.start(student(43), assessmentId).attempt();
        clock.advance(Duration.ofMinutes(31));

        attempts.get(student(41), viewed.id());
        assertThrows(AssessmentConflictException.class,
                () -> attempts.saveAnswers(student(42), autosaved.id(), new SaveAnswersRequest(List.of())));
        attempts.finalizeExpired();

        for (AttemptDTO attempt : List.of(viewed, autosaved, swept)) {
            assertEquals(GradingDispatchStatus.PENDING, outbox.findById(attempt.id()).orElseThrow().getStatus(), attempt.id().toString());
        }
    }

    @Test
    void dispatchSendsTheAnswersWithTheKeyAndMarksTheRowSent() {
        UUID assessmentId = publishedAssessment(1, 30);
        CurrentActor student = student(STUDENT);
        AttemptDTO attempt = attempts.start(student, assessmentId).attempt();
        answer(student, attempt, QuizType.SINGLE_CHOICE, "final");
        answer(student, attempt, QuizType.MULTIPLE_CHOICE, "int");
        clock.advance(Duration.ofMinutes(5));
        attempts.submit(student, attempt.id(), null);

        assertTrue(dispatch.dispatchDue() >= 1);

        List<GradeAttemptRequest> sent = GRADING.requestsFor(attempt.id());
        assertEquals(1, sent.size());
        GradeAttemptRequest request = sent.get(0);
        assertEquals(assessmentId.toString(), request.getAssessmentId());
        assertEquals(STUDENT, request.getUserId());
        assertEquals("", request.getParticipantId());
        assertEquals(0L, request.getTenantId());
        assertEquals(START.plus(Duration.ofMinutes(5)).getEpochSecond(), request.getSubmittedAt().getSeconds());
        assertEquals(3, request.getQuestionsCount());

        QuestionToGrade single = byKind(request, QuestionKind.QUESTION_KIND_SINGLE_CHOICE);
        assertEquals("1.00", single.getPoints());
        assertTrue(single.getRevisionNumber() >= 1);
        assertEquals(Set.of(optionId(attempt, QuizType.SINGLE_CHOICE, "final").toString()), Set.copyOf(single.getCorrectOptionIdsList()));
        assertEquals(Set.of(optionId(attempt, QuizType.SINGLE_CHOICE, "final").toString()), Set.copyOf(single.getSelectedOptionIdsList()));

        QuestionToGrade multiple = byKind(request, QuestionKind.QUESTION_KIND_MULTIPLE_CHOICE);
        assertEquals(Set.of(optionId(attempt, QuizType.MULTIPLE_CHOICE, "int").toString(),
                optionId(attempt, QuizType.MULTIPLE_CHOICE, "boolean").toString()), Set.copyOf(multiple.getCorrectOptionIdsList()));
        assertEquals(Set.of(optionId(attempt, QuizType.MULTIPLE_CHOICE, "int").toString()), Set.copyOf(multiple.getSelectedOptionIdsList()));

        QuestionToGrade trueFalse = byKind(request, QuestionKind.QUESTION_KIND_TRUE_FALSE);
        assertEquals(Set.of(optionId(attempt, QuizType.TRUE_FALSE, "True").toString()), Set.copyOf(trueFalse.getCorrectOptionIdsList()));
        assertEquals(0, trueFalse.getSelectedOptionIdsCount());

        AttemptGradingOutbox row = outbox.findById(attempt.id()).orElseThrow();
        assertEquals(GradingDispatchStatus.SENT, row.getStatus());
        assertEquals(1, row.getAttempts());
        assertEquals(clock.instant(), row.getSentAt());
        assertNull(row.getLastError());
        assertTrue(GRADING.tokens().stream().allMatch(GRADING_TOKEN::equals));

        dispatch.dispatchDue();
        assertEquals(1, GRADING.requestsFor(attempt.id()).size());
    }

    @Test
    void aGuestAttemptIsSentWithItsParticipant() {
        UUID assessmentId = publishedAssessment(1, 30);
        UUID participant = new GuestFixtures(jdbc).invite(assessmentId);
        CurrentActor guest = TestActors.actorOf(TestActors.guest(participant, assessmentId));
        AttemptDTO attempt = attempts.start(guest, assessmentId).attempt();
        attempts.submit(guest, attempt.id(), null);

        dispatch.dispatchDue();

        GradeAttemptRequest request = GRADING.requestsFor(attempt.id()).get(0);
        assertEquals(participant.toString(), request.getParticipantId());
        assertEquals(0L, request.getUserId());
    }

    @Test
    void anAttemptStillInProgressIsNeverSent() {
        UUID assessmentId = publishedAssessment(1, 30);
        AttemptDTO attempt = attempts.start(student(STUDENT), assessmentId).attempt();

        dispatch.dispatchDue();

        assertTrue(GRADING.requestsFor(attempt.id()).isEmpty());
    }

    @Test
    void anUnavailableGradingServiceKeepsTheRowPendingWithGrowingBackoff() {
        UUID assessmentId = publishedAssessment(1, 30);
        CurrentActor student = student(STUDENT);
        AttemptDTO attempt = attempts.start(student, assessmentId).attempt();
        attempts.submit(student, attempt.id(), null);
        GRADING.mode(FakeGradingServer.Mode.UNAVAILABLE);

        dispatch.dispatchDue();

        AttemptGradingOutbox first = outbox.findById(attempt.id()).orElseThrow();
        assertEquals(GradingDispatchStatus.PENDING, first.getStatus());
        assertEquals(1, first.getAttempts());
        assertEquals(START.plusSeconds(30), first.getNextAttemptAt());
        assertTrue(first.getLastError().contains("UNAVAILABLE"), first.getLastError());

        clock.advance(Duration.ofSeconds(10));
        dispatch.dispatchDue();
        assertEquals(1, GRADING.requestsFor(attempt.id()).size());

        clock.advance(Duration.ofSeconds(21));
        dispatch.dispatchDue();
        AttemptGradingOutbox second = outbox.findById(attempt.id()).orElseThrow();
        assertEquals(2, second.getAttempts());
        assertEquals(clock.instant().plusSeconds(60), second.getNextAttemptAt());

        GRADING.mode(FakeGradingServer.Mode.OK);
        clock.advance(Duration.ofSeconds(61));
        dispatch.dispatchDue();
        AttemptGradingOutbox done = outbox.findById(attempt.id()).orElseThrow();
        assertEquals(GradingDispatchStatus.SENT, done.getStatus());
        assertEquals(3, done.getAttempts());
        assertNull(done.getLastError());
    }

    @Test
    void aRejectedPayloadMarksTheRowFailedAndIsNotRetried() {
        UUID assessmentId = publishedAssessment(1, 30);
        CurrentActor student = student(STUDENT);
        AttemptDTO attempt = attempts.start(student, assessmentId).attempt();
        attempts.submit(student, attempt.id(), null);
        GRADING.mode(FakeGradingServer.Mode.INVALID_ARGUMENT);

        dispatch.dispatchDue();

        AttemptGradingOutbox row = outbox.findById(attempt.id()).orElseThrow();
        assertEquals(GradingDispatchStatus.FAILED, row.getStatus());
        assertTrue(row.getLastError().contains("bad payload"), row.getLastError());

        GRADING.mode(FakeGradingServer.Mode.OK);
        clock.advance(Duration.ofHours(2));
        dispatch.dispatchDue();
        assertEquals(1, GRADING.requestsFor(attempt.id()).size());
        assertEquals(GradingDispatchStatus.FAILED, outbox.findById(attempt.id()).orElseThrow().getStatus());
    }

    private QuestionToGrade byKind(GradeAttemptRequest request, QuestionKind kind) {
        return request.getQuestionsList().stream().filter(question -> question.getKind() == kind).findFirst().orElseThrow();
    }

    private CurrentActor student(long userId) {
        return TestActors.actorOf(TestActors.student(userId));
    }

    private AttemptDTO.Question question(AttemptDTO attempt, QuizType quizType) {
        return attempt.questions().stream().filter(question -> question.quizType() == quizType).findFirst().orElseThrow();
    }

    private UUID optionId(AttemptDTO attempt, QuizType quizType, String content) {
        return question(attempt, quizType).options().stream()
                .filter(option -> option.content().equals(content)).findFirst().orElseThrow().id();
    }

    private void answer(CurrentActor actor, AttemptDTO attempt, QuizType quizType, String... contents) {
        List<UUID> selected = List.of(contents).stream().map(content -> optionId(attempt, quizType, content)).collect(Collectors.toList());
        attempts.saveAnswers(actor, attempt.id(),
                new SaveAnswersRequest(List.of(new AnswerInput(question(attempt, quizType).id(), selected, null))));
    }

    private UUID publishedAssessment(int maxAttempts, int durationMinutes) {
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

    private void activeQuestion(UUID bankId, QuizType quizType, String content, List<QuestionOptionDTO> options) {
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
    }

    private static QuestionOptionDTO option(String content, boolean correct) {
        QuestionOptionDTO option = new QuestionOptionDTO();
        option.setContent(content);
        option.setIsCorrect(correct);
        return option;
    }
}
