package org.example.gradingservice;

import org.example.gradingservice.domain.AttemptGrade;
import org.example.gradingservice.dto.AttemptGradeResult;
import org.example.gradingservice.dto.GradeAttemptCommand;
import org.example.gradingservice.dto.GradeAttemptCommand.Question;
import org.example.gradingservice.enums.GradeItemStatus;
import org.example.gradingservice.enums.GradeStatus;
import org.example.gradingservice.enums.GradedQuestionKind;
import org.example.gradingservice.exception.BusinessValidationException;
import org.example.gradingservice.exception.GradeConflictException;
import org.example.gradingservice.exception.ResourceNotFoundException;
import org.example.gradingservice.repository.AttemptGradeRepository;
import org.example.gradingservice.service.AutoGradingService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AutoGradingServiceTest extends GradingIntegrationTest {
    private final UUID a = UUID.randomUUID();
    private final UUID b = UUID.randomUUID();
    private final UUID c = UUID.randomUUID();

    @Autowired
    AutoGradingService grading;
    @Autowired
    AttemptGradeRepository grades;

    @Test
    void gradesEveryKindAndKeepsTheKeyVersionAndTheSelections() {
        Question single = question(GradedQuestionKind.SINGLE_CHOICE, "2.00", Set.of(a), Set.of(a));
        Question multiple = question(GradedQuestionKind.MULTIPLE_CHOICE, "3.00", Set.of(a, b), Set.of(a));
        Question bool = question(GradedQuestionKind.TRUE_FALSE, "1.00", Set.of(b), Set.of(b));
        Question essay = question(GradedQuestionKind.ESSAY, "5.00", Set.of(), Set.of());
        UUID attemptId = UUID.randomUUID();

        AttemptGradeResult result = grading.grade(userAttempt(attemptId, 7, single, multiple, bool, essay));

        assertEquals(attemptId, result.attemptId());
        assertEquals(GradeStatus.DRAFT, result.status());
        assertEquals("mcq-all-or-nothing-v1", result.formulaVersion());
        assertEquals(new BigDecimal("3.00"), result.autoScore());
        assertEquals(new BigDecimal("6.00"), result.maxAutoScore());
        assertEquals(new BigDecimal("11.00"), result.maxScore());
        assertEquals(1, result.pendingManualCount());
        assertFalse(result.alreadyGraded());
        assertEquals(List.of(new BigDecimal("2.00"), new BigDecimal("0.00"), new BigDecimal("1.00")),
                result.items().subList(0, 3).stream().map(AttemptGradeResult.Item::awarded).toList());
        assertEquals(GradeItemStatus.PENDING_MANUAL, result.items().get(3).status());
        assertNull(result.items().get(3).awarded());

        AttemptGrade stored = grades.findWithItemsByAttemptId(attemptId).orElseThrow();
        assertEquals(64, stored.getRequestHash().length());
        assertEquals(7L, stored.getUserId());
        assertNull(stored.getParticipantId());
        assertEquals(3, stored.getItems().get(1).getRevisionNumber());
        assertEquals(GradeAttemptCommand.sorted(Set.of(a, b)), stored.getItems().get(1).getCorrectOptionIds());
        assertEquals(a.toString(), stored.getItems().get(1).getSelectedOptionIds());
    }

    @Test
    void aGuestAttemptIsStoredWithItsParticipant() {
        UUID participant = UUID.randomUUID();
        UUID attemptId = UUID.randomUUID();
        GradeAttemptCommand command = new GradeAttemptCommand(attemptId, UUID.randomUUID(), null, participant, null,
                SUBMITTED_AT, List.of(question(GradedQuestionKind.SINGLE_CHOICE, "1.00", Set.of(a), Set.of(a))));

        grading.grade(command);

        AttemptGrade stored = grades.findWithItemsByAttemptId(attemptId).orElseThrow();
        assertEquals(participant, stored.getParticipantId());
        assertNull(stored.getUserId());
    }

    @Test
    void sendingTheSameAttemptAgainReturnsTheStoredGrade() {
        GradeAttemptCommand command = userAttempt(UUID.randomUUID(), 7,
                question(GradedQuestionKind.SINGLE_CHOICE, "2.00", Set.of(a), Set.of(a)));

        AttemptGradeResult first = grading.grade(command);
        AttemptGradeResult second = grading.grade(command);

        assertFalse(first.alreadyGraded());
        assertTrue(second.alreadyGraded());
        assertEquals(first.gradeId(), second.gradeId());
        assertEquals(first.autoScore(), second.autoScore());
        assertEquals(1, grades.findAll().stream().filter(grade -> grade.getAttemptId().equals(command.attemptId())).count());
    }

    @Test
    void theSameAttemptWithDifferentAnswersIsAConflictAndChangesNothing() {
        UUID questionId = UUID.randomUUID();
        UUID attemptId = UUID.randomUUID();
        UUID assessmentId = UUID.randomUUID();
        GradeAttemptCommand original = new GradeAttemptCommand(attemptId, assessmentId, 7L, null, null, SUBMITTED_AT,
                List.of(new Question(questionId, GradedQuestionKind.SINGLE_CHOICE, new BigDecimal("2.00"), 1, Set.of(a), Set.of(a))));
        GradeAttemptCommand changed = new GradeAttemptCommand(attemptId, assessmentId, 7L, null, null, SUBMITTED_AT,
                List.of(new Question(questionId, GradedQuestionKind.SINGLE_CHOICE, new BigDecimal("2.00"), 1, Set.of(a), Set.of(b))));
        AttemptGradeResult stored = grading.grade(original);

        assertThrows(GradeConflictException.class, () -> grading.grade(changed));

        assertEquals(stored.autoScore(), grading.get(attemptId).autoScore());
    }

    @Test
    void simultaneousRequestsForOneAttemptCreateExactlyOneGrade() throws Exception {
        GradeAttemptCommand command = userAttempt(UUID.randomUUID(), 7,
                question(GradedQuestionKind.SINGLE_CHOICE, "2.00", Set.of(a), Set.of(a)));
        int callers = 8;
        ExecutorService pool = Executors.newFixedThreadPool(callers);
        CountDownLatch ready = new CountDownLatch(callers);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<AttemptGradeResult>> futures = new ArrayList<>();
        for (int i = 0; i < callers; i++) {
            futures.add(pool.submit(() -> {
                ready.countDown();
                go.await();
                return grading.grade(command);
            }));
        }
        ready.await();
        go.countDown();

        List<AttemptGradeResult> results = new ArrayList<>();
        for (Future<AttemptGradeResult> future : futures) {
            results.add(future.get());
        }
        pool.shutdown();

        assertEquals(1, results.stream().map(AttemptGradeResult::gradeId).distinct().count());
        assertEquals(1, results.stream().filter(result -> !result.alreadyGraded()).count());
        assertEquals(1, grades.findAll().stream().filter(grade -> grade.getAttemptId().equals(command.attemptId())).count());
    }

    @Test
    void invalidCommandsAreRejectedWithFieldErrors() {
        Question good = question(GradedQuestionKind.SINGLE_CHOICE, "1.00", Set.of(a), Set.of(a));
        UUID attemptId = UUID.randomUUID();
        UUID assessmentId = UUID.randomUUID();

        assertErrors(new GradeAttemptCommand(attemptId, assessmentId, null, null, null, SUBMITTED_AT, List.of(good)), "owner");
        assertErrors(new GradeAttemptCommand(attemptId, assessmentId, 7L, UUID.randomUUID(), null, SUBMITTED_AT, List.of(good)), "owner");
        assertErrors(new GradeAttemptCommand(attemptId, assessmentId, 7L, null, null, SUBMITTED_AT, List.of()), "questions");
        assertErrors(new GradeAttemptCommand(attemptId, assessmentId, 7L, null, null, SUBMITTED_AT, List.of(good, good)),
                "questions[1].assessment_question_id");
        assertErrors(userAttempt(attemptId, 7, question(GradedQuestionKind.SINGLE_CHOICE, "-1.00", Set.of(a), Set.of())),
                "questions[0].points");
        assertErrors(userAttempt(attemptId, 7, question(GradedQuestionKind.MULTIPLE_CHOICE, "1.00", Set.of(), Set.of(a))),
                "questions[0].correct_option_ids");
        assertErrors(new GradeAttemptCommand(attemptId, assessmentId, 7L, null, null, SUBMITTED_AT, List.of(
                        new Question(UUID.randomUUID(), GradedQuestionKind.ESSAY, new BigDecimal("1.00"), 0, Set.of(), Set.of()))),
                "questions[0].revision_number");
        assertTrue(grades.findWithItemsByAttemptId(attemptId).isEmpty());
    }

    @Test
    void anOpenQuestionNeedsNoAnswerKey() {
        AttemptGradeResult result = grading.grade(userAttempt(UUID.randomUUID(), 7,
                question(GradedQuestionKind.CODING, "10.00", Set.of(), Set.of())));

        assertEquals(new BigDecimal("0.00"), result.autoScore());
        assertEquals(new BigDecimal("0.00"), result.maxAutoScore());
        assertEquals(new BigDecimal("10.00"), result.maxScore());
        assertEquals(1, result.pendingManualCount());
    }

    @Test
    void getReturnsTheStoredGradeOrNotFound() {
        GradeAttemptCommand command = userAttempt(UUID.randomUUID(), 7,
                question(GradedQuestionKind.TRUE_FALSE, "1.00", Set.of(c), Set.of(c)));
        AttemptGradeResult stored = grading.grade(command);

        AttemptGradeResult read = grading.get(command.attemptId());

        assertEquals(stored.gradeId(), read.gradeId());
        assertTrue(read.alreadyGraded());
        assertThrows(ResourceNotFoundException.class, () -> grading.get(UUID.randomUUID()));
    }

    private void assertErrors(GradeAttemptCommand command, String expectedField) {
        BusinessValidationException error = assertThrows(BusinessValidationException.class, () -> grading.grade(command));
        assertTrue(error.getErrors().containsKey(expectedField), error.getErrors().toString());
    }
}
