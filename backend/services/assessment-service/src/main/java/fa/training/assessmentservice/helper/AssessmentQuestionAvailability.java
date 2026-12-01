package fa.training.assessmentservice.helper;

import fa.training.assessmentservice.base.crud.validation.ValidationContext;
import fa.training.assessmentservice.domain.Assessment;
import fa.training.assessmentservice.domain.AssessmentBank;
import fa.training.assessmentservice.domain.AssessmentQuestion;
import fa.training.assessmentservice.domain.Question;
import fa.training.assessmentservice.enums.AssessmentType;
import fa.training.assessmentservice.enums.QuestionEnums.Difficulty;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionStatus;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.repository.QuestionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class AssessmentQuestionAvailability {
    private static final Difficulty[] DIFFICULTIES = {
            Difficulty.EASY, Difficulty.MEDIUM, Difficulty.HARD};
    private final QuestionRepository questions;

    public void validate(Assessment assessment, ValidationContext context) {
        plan(assessment, context);
    }

    public List<AssessmentQuestion> select(Assessment assessment, ValidationContext context) {
        Plan plan = plan(assessment, context);
        if (plan == null || plan.banks().isEmpty()) return List.of();

        List<AssessmentQuestion> selected = new ArrayList<>();
        for (int bankIndex = 0; bankIndex < plan.banks().size(); bankIndex++) {
            AssessmentBank source = plan.banks().get(bankIndex);
            for (int difficultyIndex = 0; difficultyIndex < DIFFICULTIES.length; difficultyIndex++) {
                int required = plan.counts()[bankIndex][difficultyIndex];
                if (required == 0) continue;
                List<Question> candidates = questions
                        .findByBank_IdAndTypeAndDifficultyAndStatusOrderByIdAsc(
                                source.getBank().getId(), source.getBank().getQuestionType(),
                                DIFFICULTIES[difficultyIndex], QuestionStatus.ACTIVE, PageRequest.of(0, required));
                if (candidates.size() != required) {
                    context.add("banks", "Available questions changed while publishing; retry");
                    return List.of();
                }
                for (Question question : candidates) {
                    selected.add(toAssessmentQuestion(assessment, source, question, selected.size() + 1));
                }
            }
        }
        return selected;
    }

    public List<AssessmentQuestion> fillRandomRemaining(Assessment assessment, ValidationContext context) {
        if (!hasQuestionBasedContent(assessment)) return List.of();

        Plan plan = plan(assessment, context);
        if (plan == null) return List.of();
        List<AssessmentQuestion> alreadySelected = assessment.getSelectedQuestions();
        Set<UUID> selectedIds = new HashSet<>();
        Map<UUID, Integer> bankIndexes = new HashMap<>();
        for (int index = 0; index < plan.banks().size(); index++) {
            bankIndexes.put(plan.banks().get(index).getBank().getId(), index);
        }
        int[][] remaining = new int[plan.banks().size()][DIFFICULTIES.length];
        for (int bankIndex = 0; bankIndex < plan.banks().size(); bankIndex++) {
            System.arraycopy(plan.counts()[bankIndex], 0, remaining[bankIndex], 0, DIFFICULTIES.length);
        }
        for (AssessmentQuestion selected : alreadySelected) {
            if (selected.getQuestion() == null || selected.getBank() == null) {
                context.add("questions", "Selected questions contain a missing bank or question");
                continue;
            }
            selectedIds.add(selected.getQuestion().getId());
            Integer bankIndex = bankIndexes.get(selected.getBank().getId());
            int difficultyIndex = difficultyIndex(selected.getDifficulty());
            if (bankIndex == null || difficultyIndex < 0) {
                context.add("questions", "Selected question does not match a configured bank and difficulty");
                continue;
            }
            remaining[bankIndex][difficultyIndex]--;
        }
        if (context.hasErrors()) return List.of();
        for (int[] bankCounts : remaining) {
            for (int count : bankCounts) {
                if (count < 0) {
                    context.add("questions", "Selected questions exceed a configured bank difficulty count");
                    return List.of();
                }
            }
        }
        int remainingTotal = 0;
        for (int[] bankCounts : remaining) {
            for (int count : bankCounts) remainingTotal += count;
        }
        if (remainingTotal == 0) return List.of();

        List<List<List<Question>>> pools = new ArrayList<>();
        for (AssessmentBank bank : plan.banks()) {
            List<List<Question>> byDifficulty = new ArrayList<>();
            for (Difficulty difficulty : DIFFICULTIES) {
                List<Question> pool = new ArrayList<>(questions
                        .findByBank_IdAndTypeAndDifficultyAndStatusOrderByIdAsc(
                                bank.getBank().getId(), bank.getBank().getQuestionType(),
                                difficulty, QuestionStatus.ACTIVE, Pageable.unpaged()));
                pool.removeIf(question -> selectedIds.contains(question.getId()));
                Collections.shuffle(pool);
                byDifficulty.add(pool);
            }
            pools.add(byDifficulty);
        }

        for (int bankIndex = 0; bankIndex < remaining.length; bankIndex++) {
            for (int difficultyIndex = 0; difficultyIndex < DIFFICULTIES.length; difficultyIndex++) {
                if (pools.get(bankIndex).get(difficultyIndex).size() < remaining[bankIndex][difficultyIndex]) {
                    context.add("questions", "Not enough active questions to fill the configured bank difficulty counts");
                    return List.of();
                }
            }
        }

        int nextOrder = alreadySelected.stream().mapToInt(AssessmentQuestion::getOrderIndex).max().orElse(0) + 1;
        List<AssessmentQuestion> additions = new ArrayList<>();
        for (int bankIndex = 0; bankIndex < plan.banks().size(); bankIndex++) {
            for (int difficultyIndex = 0; difficultyIndex < DIFFICULTIES.length; difficultyIndex++) {
                List<Question> pool = pools.get(bankIndex).get(difficultyIndex);
                for (int index = 0; index < remaining[bankIndex][difficultyIndex]; index++) {
                    additions.add(toAssessmentQuestion(assessment, plan.banks().get(bankIndex),
                            pool.get(index), nextOrder++));
                }
            }
        }
        return additions;
    }

    private Plan plan(Assessment assessment, ValidationContext context) {
        if (!hasQuestionBasedContent(assessment)) return new Plan(List.of(), new int[0][0]);

        List<AssessmentBank> banks = new ArrayList<>(assessment.getBanks());
        banks.sort(Comparator.comparing(link -> link.getBank().getId()));
        if (banks.isEmpty()) {
            context.add("banks", "At least one question bank is required");
            return null;
        }

        int[][] counts = new int[banks.size()][DIFFICULTIES.length];
        int total = 0;
        int[] difficultyTotals = new int[DIFFICULTIES.length];
        for (int bankIndex = 0; bankIndex < banks.size(); bankIndex++) {
            AssessmentBank bank = banks.get(bankIndex);
            counts[bankIndex][0] = valueOrZero(bank.getEasyCount());
            counts[bankIndex][1] = valueOrZero(bank.getMediumCount());
            counts[bankIndex][2] = valueOrZero(bank.getHardCount());
            int bankTotal = counts[bankIndex][0] + counts[bankIndex][1] + counts[bankIndex][2];
            if (bankTotal != valueOrZero(bank.getQuestionCount())) {
                context.add("banks", "Each bank total must equal its configured difficulty counts");
                return null;
            }
            total += bankTotal;
            for (int difficultyIndex = 0; difficultyIndex < DIFFICULTIES.length; difficultyIndex++) {
                difficultyTotals[difficultyIndex] += counts[bankIndex][difficultyIndex];
                long available = questions.countByBank_IdAndTypeAndDifficultyAndStatus(
                        bank.getBank().getId(), bank.getBank().getQuestionType(),
                        DIFFICULTIES[difficultyIndex], QuestionStatus.ACTIVE);
                if (counts[bankIndex][difficultyIndex] > available) {
                    context.add("banks", bank.getBank().getName() + " does not have enough active "
                            + DIFFICULTIES[difficultyIndex].name().toLowerCase() + " questions");
                }
            }
        }
        if (total < 1 || total > 100 || total != valueOrZero(assessment.getQuestionCount())) {
            context.add("questionCount", "Bank question counts must total between 1 and 100 questions");
        }
        if (difficultyTotals[0] != valueOrZero(assessment.getEasyCount())
                || difficultyTotals[1] != valueOrZero(assessment.getMediumCount())
                || difficultyTotals[2] != valueOrZero(assessment.getHardCount())) {
            context.add("difficultyCount", "Assessment difficulty totals must match the configured banks");
        }
        return context.hasErrors() ? null : new Plan(banks, counts);
    }

    private AssessmentQuestion toAssessmentQuestion(Assessment assessment, AssessmentBank source,
                                                     Question question, int order) {
        AssessmentQuestion snapshot = new AssessmentQuestion();
        snapshot.setAssessment(assessment);
        snapshot.setBank(source.getBank());
        snapshot.setQuestion(question);
        snapshot.setRevision(question.getCurrentRevision());
        snapshot.setDifficulty(question.getDifficulty());
        snapshot.setOrderIndex(order);
        return snapshot;
    }

    private int difficultyIndex(Difficulty difficulty) {
        for (int index = 0; index < DIFFICULTIES.length; index++) {
            if (DIFFICULTIES[index] == difficulty) return index;
        }
        return -1;
    }

    private int valueOrZero(Integer value) {
        return value == null ? 0 : value;
    }

    private boolean hasQuestionBasedContent(Assessment assessment) {
        List<AssessmentType> contentTypes = assessment.getContentTypes();
        if (contentTypes == null || contentTypes.isEmpty()) {
            AssessmentType legacyType = assessment.getType();
            return legacyType == AssessmentType.QUIZ
                    || legacyType == AssessmentType.ESSAY
                    || legacyType == AssessmentType.CODING;
        }
        return contentTypes.stream().anyMatch(type ->
                type == AssessmentType.QUIZ || type == AssessmentType.ESSAY || type == AssessmentType.CODING);
    }

    private record Plan(List<AssessmentBank> banks, int[][] counts) {
    }
}
