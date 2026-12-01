package fa.training.assessmentservice.helper;

import fa.training.assessmentservice.base.crud.validation.ValidationContext;
import fa.training.assessmentservice.domain.Assessment;
import fa.training.assessmentservice.domain.AssessmentBank;
import fa.training.assessmentservice.domain.AssessmentQuestion;
import fa.training.assessmentservice.domain.Question;
import fa.training.assessmentservice.domain.QuestionBank;
import fa.training.assessmentservice.domain.QuestionRevision;
import fa.training.assessmentservice.enums.AssessmentType;
import fa.training.assessmentservice.enums.QuestionEnums.Difficulty;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionStatus;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.repository.QuestionRepository;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Pageable;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class AssessmentQuestionAvailabilityTest {
    private static final UUID FIRST_BANK = UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID SECOND_BANK = UUID.fromString("00000000-0000-0000-0000-000000000002");
    private static final UUID THIRD_BANK = UUID.fromString("00000000-0000-0000-0000-000000000003");

    @Test
    void acceptsExactBankAndDifficultyCountsWhenMatchingQuestionsExist() {
        Assessment assessment = assessment(3, 1, 1, 1, Map.of(FIRST_BANK, 2, SECOND_BANK, 1));
        QuestionRepository repository = repository(Map.of(
                new Capacity(FIRST_BANK, Difficulty.EASY), 1L,
                new Capacity(FIRST_BANK, Difficulty.MEDIUM), 1L,
                new Capacity(SECOND_BANK, Difficulty.HARD), 1L));

        ValidationContext context = new ValidationContext();
        new AssessmentQuestionAvailability(repository).validate(assessment, context);

        assertFalse(context.hasErrors());
    }

    @Test
    void rejectsWhenBankAndDifficultyTotalsLookSufficientButCannotBeCombined() {
        Assessment assessment = assessment(9, 3, 3, 3,
                Map.of(FIRST_BANK, 3, SECOND_BANK, 3, THIRD_BANK, 3));
        QuestionRepository repository = repository(Map.of(
                new Capacity(FIRST_BANK, Difficulty.EASY), 3L,
                new Capacity(SECOND_BANK, Difficulty.EASY), 3L,
                new Capacity(THIRD_BANK, Difficulty.MEDIUM), 3L,
                new Capacity(THIRD_BANK, Difficulty.HARD), 3L));

        ValidationContext context = new ValidationContext();
        new AssessmentQuestionAvailability(repository).validate(assessment, context);

        assertTrue(context.getErrors().containsKey("banks"));
    }

    @Test
    void selectsExactCountsByBankAndDifficultyAndKeepsCurrentRevision() {
        Assessment assessment = assessment(10, 4, 4, 2,
                Map.of(FIRST_BANK, 6, SECOND_BANK, 4));
        QuestionRepository repository = repository(Map.of(
                new Capacity(FIRST_BANK, Difficulty.EASY), 4L,
                new Capacity(FIRST_BANK, Difficulty.MEDIUM), 2L,
                new Capacity(SECOND_BANK, Difficulty.MEDIUM), 2L,
                new Capacity(SECOND_BANK, Difficulty.HARD), 2L));

        ValidationContext context = new ValidationContext();
        List<AssessmentQuestion> selected =
                new AssessmentQuestionAvailability(repository).select(assessment, context);

        assertFalse(context.hasErrors());
        assertEquals(10, selected.size());
        assertEquals(6, selected.stream().filter(q -> q.getBank().getId().equals(FIRST_BANK)).count());
        assertEquals(4, selected.stream().filter(q -> q.getBank().getId().equals(SECOND_BANK)).count());
        assertEquals(4, selected.stream().filter(q -> q.getDifficulty() == Difficulty.EASY).count());
        assertEquals(4, selected.stream().filter(q -> q.getDifficulty() == Difficulty.MEDIUM).count());
        assertEquals(2, selected.stream().filter(q -> q.getDifficulty() == Difficulty.HARD).count());
        assertTrue(selected.stream().allMatch(q -> q.getRevision() == q.getQuestion().getCurrentRevision()));
    }

    @Test
    void rejectsWhenCandidatesDisappearAfterAvailabilityCount() {
        Assessment assessment = assessment(1, 1, 0, 0, Map.of(FIRST_BANK, 1));
        QuestionRepository repository = repository(Map.of(
                new Capacity(FIRST_BANK, Difficulty.EASY), 1L));
        when(repository.findByBank_IdAndTypeAndDifficultyAndStatusOrderByIdAsc(
                any(UUID.class), any(QuestionType.class), any(Difficulty.class),
                any(QuestionStatus.class), any(Pageable.class))).thenReturn(List.of());

        ValidationContext context = new ValidationContext();
        List<AssessmentQuestion> selected =
                new AssessmentQuestionAvailability(repository).select(assessment, context);

        assertTrue(selected.isEmpty());
        assertTrue(context.getErrors().containsKey("banks"));
    }

    private Assessment assessment(int count, int easy, int medium, int hard,
                                  Map<UUID, Integer> bankCounts) {
        Assessment assessment = new Assessment();
        assessment.setType(AssessmentType.QUIZ);
        assessment.setQuestionCount(count);
        assessment.setEasyCount(easy);
        assessment.setMediumCount(medium);
        assessment.setHardCount(hard);
        for (Map.Entry<UUID, Integer> entry : bankCounts.entrySet()) {
            QuestionBank bank = new QuestionBank();
            bank.setId(entry.getKey());
            AssessmentBank link = new AssessmentBank();
            link.setAssessment(assessment);
            link.setBank(bank);
            link.setQuestionCount(entry.getValue());
            assessment.getBanks().add(link);
        }
        return assessment;
    }

    private QuestionRepository repository(Map<Capacity, Long> counts) {
        QuestionRepository repository = mock(QuestionRepository.class);
        when(repository.countByBank_IdAndTypeAndDifficultyAndStatus(
                any(UUID.class), any(QuestionType.class), any(Difficulty.class), any(QuestionStatus.class)))
                .thenAnswer(invocation -> counts.getOrDefault(new Capacity(
                        invocation.getArgument(0), invocation.getArgument(2)), 0L));
        when(repository.findByBank_IdAndTypeAndDifficultyAndStatusOrderByIdAsc(
                any(UUID.class), any(QuestionType.class), any(Difficulty.class),
                any(QuestionStatus.class), any(Pageable.class))).thenAnswer(invocation -> {
            UUID bankId = invocation.getArgument(0);
            Difficulty difficulty = invocation.getArgument(2);
            Pageable page = invocation.getArgument(4);
            int available = counts.getOrDefault(new Capacity(bankId, difficulty), 0L).intValue();
            return IntStream.range(0, Math.min(available, page.getPageSize()))
                    .mapToObj(index -> question(bankId, difficulty, index)).toList();
        });
        return repository;
    }

    private Question question(UUID bankId, Difficulty difficulty, int index) {
        QuestionBank bank = new QuestionBank();
        bank.setId(bankId);
        Question question = new Question();
        question.setId(UUID.nameUUIDFromBytes(
                (bankId + ":" + difficulty + ":" + index).getBytes(StandardCharsets.UTF_8)));
        question.setBank(bank);
        question.setType(QuestionType.QUIZ);
        question.setDifficulty(difficulty);
        question.setStatus(QuestionStatus.ACTIVE);
        QuestionRevision revision = new QuestionRevision();
        revision.setId(UUID.randomUUID());
        revision.setQuestion(question);
        revision.setRevisionNumber(1);
        revision.setContent("Question " + index);
        question.getRevisions().add(revision);
        return question;
    }

    private record Capacity(UUID bankId, Difficulty difficulty) {
    }
}
