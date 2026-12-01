package fa.training.assessmentservice.helper;

import fa.training.assessmentservice.base.crud.validation.ValidationContext;
import fa.training.assessmentservice.domain.Assessment;
import fa.training.assessmentservice.domain.AssessmentBank;
import fa.training.assessmentservice.domain.AssessmentQuestion;
import fa.training.assessmentservice.domain.Question;
import fa.training.assessmentservice.domain.QuestionBank;
import fa.training.assessmentservice.domain.QuestionRevision;
import fa.training.assessmentservice.dto.AssessmentQuestionCandidateDTO;
import fa.training.assessmentservice.dto.AssessmentQuestionSelectionRequest;
import fa.training.assessmentservice.enums.AssessmentType;
import fa.training.assessmentservice.enums.QuestionEnums.Difficulty;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionStatus;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.enums.QuestionBankStatus;
import fa.training.assessmentservice.exception.BadRequestException;
import fa.training.assessmentservice.mapper.QuestionMapper;
import fa.training.assessmentservice.repository.QuestionRepository;
import fa.training.assessmentservice.repository.QuestionRevisionRepository;
import fa.training.assessmentservice.security.CurrentActor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

@Component
public class AssessmentQuestionSelection {
    private final QuestionRepository questions;
    private final QuestionRevisionRepository revisions;
    private final QuestionMapper mapper;
    private final AssessmentQuestionAvailability availability;

    public AssessmentQuestionSelection(QuestionRepository questions, QuestionRevisionRepository revisions,
                                       QuestionMapper mapper, AssessmentQuestionAvailability availability) {
        this.questions = questions;
        this.revisions = revisions;
        this.mapper = mapper;
        this.availability = availability;
    }

    public void requireAuthor(Assessment assessment) {
        CurrentActor actor = CurrentActor.require();
        boolean admin = actor.roles().stream().anyMatch(role -> "ADMIN".equalsIgnoreCase(role));
        boolean teacher = actor.roles().stream().anyMatch(role -> "TEACHER".equalsIgnoreCase(role));
        if (!admin && !teacher) {
            throw new AccessDeniedException("Assessment author access is required");
        }
        if (!admin && actor.tenantId() != null && assessment.getTenantId() != null
                && !actor.tenantId().equals(assessment.getTenantId())) {
            throw new AccessDeniedException("Assessment belongs to another tenant");
        }
    }

    public Page<AssessmentQuestionCandidateDTO> candidates(Assessment assessment, UUID bankId,
                                                              QuestionType type, Difficulty difficulty,
                                                              String search, Pageable pageable) {
        requireAuthor(assessment);
        if (pageable.getPageSize() > 100) {
            throw new BadRequestException("Page size must not exceed 100");
        }
        QuestionBank bank = assessment.getBanks().stream()
                .map(AssessmentBank::getBank)
                .filter(item -> item.getId().equals(bankId))
                .findFirst()
                .orElseThrow(() -> new BadRequestException("Choose a bank configured for this assessment"));
        requireVisibleBank(bank);
        if (bank.getStatus() != QuestionBankStatus.PUBLISHED) {
            throw new BadRequestException("Choose a published question bank");
        }

        Specification<Question> spec = (root, query, cb) -> cb.and(
                cb.equal(root.get("bank").get("id"), bankId),
                cb.equal(root.get("status"), QuestionStatus.ACTIVE));
        if (type != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("type"), type));
        }
        if (difficulty != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("difficulty"), difficulty));
        }
        if (search != null && !search.isBlank()) {
            spec = spec.and(QuestionSpecification.search(search));
        }
        return questions.findAll(spec, pageable)
                .map(question -> toResponse(question.getId(), question.getCurrentRevision(), null));
    }

    public List<AssessmentQuestionCandidateDTO> selected(Assessment assessment) {
        requireAuthor(assessment);
        assessment.getSelectedQuestions().forEach(link -> requireVisibleBank(link.getBank()));
        return assessment.getSelectedQuestions().stream()
                .sorted(Comparator.comparingInt(AssessmentQuestion::getOrderIndex))
                .map(link -> toResponse(link.getQuestion().getId(), link.getRevision(), link.getOrderIndex()))
                .toList();
    }

    public void replace(Assessment assessment, AssessmentQuestionSelectionRequest request,
                        ValidationContext context) {
        requireAuthor(assessment);
        if (request == null || request.questions() == null) {
            context.add("questions", "Question list is required");
            return;
        }
        if (request.questions().size() > 100) {
            context.add("questions", "An assessment can have at most 100 questions");
            return;
        }

        Map<UUID, AssessmentQuestion> existing = new HashMap<>();
        for (AssessmentQuestion link : assessment.getSelectedQuestions()) {
            existing.put(link.getQuestion().getId(), link);
        }
        Set<UUID> seen = new HashSet<>();
        List<Resolved> resolved = new ArrayList<>();
        for (int index = 0; index < request.questions().size(); index++) {
            AssessmentQuestionSelectionRequest.QuestionReference ref = request.questions().get(index);
            if (ref == null || ref.questionId() == null || ref.revisionId() == null) {
                context.add("questions[" + index + "]", "Question and revision are required");
                continue;
            }
            if (!seen.add(ref.questionId())) {
                context.add("questions[" + index + "]", "Question is selected more than once");
                continue;
            }
            Question question = questions.findById(ref.questionId()).orElse(null);
            QuestionRevision revision = revisions.findById(ref.revisionId()).orElse(null);
            if (question == null || revision == null
                    || !revision.getQuestion().getId().equals(question.getId())) {
                context.add("questions[" + index + "]", "Question revision was not found");
                continue;
            }
            requireVisibleBank(question.getBank());
            AssessmentQuestion previous = existing.get(question.getId());
            if (previous == null || !previous.getRevision().getId().equals(revision.getId())) {
                if (!question.getCurrentRevision().getId().equals(revision.getId())) {
                    context.add("questions[" + index + "]", "Question changed; refresh its latest revision");
                    continue;
                }
            }
            Difficulty selectedDifficulty = difficulty(question, revision);
            resolved.add(new Resolved(question, revision, selectedDifficulty, index + 1));
        }
        validateResolved(assessment, resolved, request.complete(), context);
        if (context.hasErrors()) return;

        assessment.getSelectedQuestions().removeIf(link -> !seen.contains(link.getQuestion().getId()));
        for (Resolved item : resolved) {
            AssessmentQuestion link = existing.get(item.question().getId());
            if (link == null) {
                link = new AssessmentQuestion();
                link.setAssessment(assessment);
                assessment.getSelectedQuestions().add(link);
            }
            link.setBank(item.question().getBank());
            link.setQuestion(item.question());
            link.setRevision(item.revision());
            link.setDifficulty(item.difficulty());
            link.setOrderIndex(item.order());
        }
        assessment.getSelectedQuestions().sort(Comparator.comparingInt(AssessmentQuestion::getOrderIndex));
    }

    public void fillRandom(Assessment assessment, ValidationContext context) {
        requireAuthor(assessment);
        assessment.getBanks().forEach(bank -> requireVisibleBank(bank.getBank()));
        validateCompleteOrPartial(assessment, false, context);
        if (context.hasErrors()) return;
        List<AssessmentQuestion> additions = availability.fillRandomRemaining(assessment, context);
        if (context.hasErrors()) return;
        assessment.getSelectedQuestions().addAll(additions);
        validateComplete(assessment, context);
    }

    public void validateComplete(Assessment assessment, ValidationContext context) {
        validateCompleteOrPartial(assessment, true, context);
    }

    private void validateCompleteOrPartial(Assessment assessment, boolean complete,
                                           ValidationContext context) {
        List<Resolved> resolved = new ArrayList<>();
        Set<UUID> seen = new HashSet<>();
        for (AssessmentQuestion link : assessment.getSelectedQuestions()) {
            Question question = link.getQuestion();
            QuestionRevision revision = link.getRevision();
            if (question == null || revision == null
                    || !revision.getQuestion().getId().equals(question.getId())
                    || !link.getBank().getId().equals(question.getBank().getId())
                    || link.getDifficulty() != difficulty(question, revision)
                    || !seen.add(question.getId())) {
                context.add("questions", "Selected questions contain a missing or duplicate revision");
                continue;
            }
            resolved.add(new Resolved(question, revision, difficulty(question, revision), link.getOrderIndex()));
        }
        validateResolved(assessment, resolved, complete, context);
    }

    private void validateResolved(Assessment assessment, List<Resolved> resolved, boolean complete,
                                  ValidationContext context) {
        List<AssessmentType> contentTypes = assessment.getContentTypes();
        if ((contentTypes == null || contentTypes.isEmpty()) && assessment.getType() != null
                && assessment.getType() != AssessmentType.MIXED) {
            contentTypes = List.of(assessment.getType());
        }
        boolean questionBased = contentTypes != null && contentTypes.stream().anyMatch(type ->
                type == AssessmentType.QUIZ || type == AssessmentType.ESSAY || type == AssessmentType.CODING);
        if (!questionBased) {
            if (!resolved.isEmpty()) context.add("questions", "This assessment does not use bank questions");
            return;
        }

        int targetTotal = assessment.getQuestionCount() == null ? 0 : assessment.getQuestionCount();
        if (resolved.size() > targetTotal || complete && resolved.size() != targetTotal) {
            context.add("questions", "Selected question count must match the configured total");
        }
        Map<UUID, Integer> bankTargets = new HashMap<>();
        Map<UUID, Map<Difficulty, Integer>> bankDifficultyTargets = new HashMap<>();
        for (AssessmentBank bank : assessment.getBanks()) {
            bankTargets.put(bank.getBank().getId(), bank.getQuestionCount());
            Map<Difficulty, Integer> targets = new EnumMap<>(Difficulty.class);
            targets.put(Difficulty.EASY, Objects.requireNonNullElse(bank.getEasyCount(), 0));
            targets.put(Difficulty.MEDIUM, Objects.requireNonNullElse(bank.getMediumCount(), 0));
            targets.put(Difficulty.HARD, Objects.requireNonNullElse(bank.getHardCount(), 0));
            bankDifficultyTargets.put(bank.getBank().getId(), targets);
        }
        Map<UUID, Integer> bankCounts = new HashMap<>();
        Map<UUID, Map<Difficulty, Integer>> bankDifficultyCounts = new HashMap<>();
        for (Resolved item : resolved) {
            Question question = item.question();
            QuestionRevision revision = item.revision();
            UUID bankId = question.getBank().getId();
            if (question.getStatus() != QuestionStatus.ACTIVE
                    || question.getBank().getStatus() != QuestionBankStatus.PUBLISHED
                    || !bankTargets.containsKey(bankId)) {
                context.add("questions", "Only active questions from published configured banks can be selected");
                continue;
            }
            QuestionType type = revision.getType() == null ? question.getType() : revision.getType();
            if (!contentTypes.contains(AssessmentType.valueOf(type.name())) || item.difficulty() == null) {
                context.add("questions", "Question type or difficulty does not match the assessment");
                continue;
            }
            bankCounts.merge(bankId, 1, Integer::sum);
            bankDifficultyCounts.computeIfAbsent(bankId, ignored -> new EnumMap<>(Difficulty.class))
                    .merge(item.difficulty(), 1, Integer::sum);
        }
        for (Map.Entry<UUID, Integer> target : bankTargets.entrySet()) {
            int actual = bankCounts.getOrDefault(target.getKey(), 0);
            if (actual > target.getValue() || complete && actual != target.getValue()) {
                context.add("banks", "Selected question count must match each bank allocation");
            }
            Map<Difficulty, Integer> difficultyTargets = bankDifficultyTargets.getOrDefault(target.getKey(), Map.of());
            Map<Difficulty, Integer> difficultyCounts = bankDifficultyCounts.getOrDefault(target.getKey(), Map.of());
            for (Difficulty difficulty : List.of(Difficulty.EASY, Difficulty.MEDIUM, Difficulty.HARD)) {
                int expected = difficultyTargets.getOrDefault(difficulty, 0);
                int actualDifficultyCount = difficultyCounts.getOrDefault(difficulty, 0);
                if (actualDifficultyCount > expected || complete && actualDifficultyCount != expected) {
                    context.add("banks", "Selected questions must match each bank's difficulty allocation");
                }
            }
        }
    }

    private Difficulty difficulty(Question question, QuestionRevision revision) {
        return revision.getDifficulty() == null ? question.getDifficulty() : revision.getDifficulty();
    }

    private void requireVisibleBank(QuestionBank bank) {
        CurrentActor actor = CurrentActor.require();
        if (actor.roles().stream().anyMatch(role -> "ADMIN".equalsIgnoreCase(role))) return;
        if (bank.isShared() || bank.getCreatedBy() == null
                || Objects.equals(bank.getCreatedBy(), actor.requireUserId())) return;
        throw new AccessDeniedException("Question bank is not visible to this author");
    }

    private AssessmentQuestionCandidateDTO toResponse(UUID questionId, QuestionRevision revision,
                                                       Integer orderIndex) {
        return new AssessmentQuestionCandidateDTO(questionId, revision.getId(), orderIndex,
                mapper.toRevisionResponse(revision));
    }

    private record Resolved(Question question, QuestionRevision revision, Difficulty difficulty, int order) {
    }
}
