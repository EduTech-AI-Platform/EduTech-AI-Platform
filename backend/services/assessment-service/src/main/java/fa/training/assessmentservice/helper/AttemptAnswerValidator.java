package fa.training.assessmentservice.helper;

import fa.training.assessmentservice.base.crud.validation.ValidationContext;
import fa.training.assessmentservice.domain.AssessmentQuestion;
import fa.training.assessmentservice.domain.QuestionOption;
import fa.training.assessmentservice.domain.QuestionRevision;
import fa.training.assessmentservice.dto.request.SaveAnswersRequest.AnswerInput;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import org.springframework.stereotype.Component;

import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Component
public class AttemptAnswerValidator {

    static final int MAX_ESSAY_LENGTH = 100_000;
    static final int MAX_CODE_LENGTH = 100_000;
    static final int MAX_SHORT_ANSWER_LENGTH = 2_000;

    public void validate(List<AnswerInput> inputs, Map<UUID, AssessmentQuestion> questions) {
        ValidationContext context = new ValidationContext();
        Set<UUID> seen = new HashSet<>();
        for (int i = 0; i < inputs.size(); i++) {
            AnswerInput input = inputs.get(i);
            String field = "answers[" + i + "]";
            AssessmentQuestion question = questions.get(input.questionId());
            if (question == null) {
                context.add(field + ".questionId", "Question does not belong to this assessment");
                continue;
            }
            if (!seen.add(input.questionId())) {
                context.add(field + ".questionId", "Question is answered more than once");
                continue;
            }
            validateAnswer(field, input, question.getRevision(), context);
        }
        context.throwIfErrors();
    }

    private void validateAnswer(String field, AnswerInput input, QuestionRevision revision, ValidationContext context) {
        Set<UUID> selected = new LinkedHashSet<>(input.selectedOptionIds() == null ? List.of() : input.selectedOptionIds());
        String text = input.text();
        boolean hasText = text != null && !text.isBlank();

        if (revision.getType() == QuestionType.ESSAY) {
            noOptions(field, selected, "Essay questions have no options", context);
            maxLength(field, text, MAX_ESSAY_LENGTH, context);
            return;
        }

        if (revision.getType() == QuestionType.CODING) {
            noOptions(field, selected, "Coding questions have no options", context);
            maxLength(field, text, MAX_CODE_LENGTH, context);
            return;
        }

        switch (revision.getQuizType()) {
            case SHORT_ANSWER -> {
                noOptions(field, selected, "Short-answer questions have no options", context);
                maxLength(field, text, MAX_SHORT_ANSWER_LENGTH, context);
            }
            case SINGLE_CHOICE, TRUE_FALSE -> {
                if (selected.size() > 1) {
                    context.add(field + ".selectedOptionIds", "Select at most one option");
                }
                optionsBelong(field, selected, revision, context);
                noText(field, hasText, context);
            }
            case MULTIPLE_CHOICE -> {
                optionsBelong(field, selected, revision, context);
                noText(field, hasText, context);
            }
        }
    }

    private void optionsBelong(String field, Set<UUID> selected, QuestionRevision revision, ValidationContext context) {
        Set<UUID> valid = revision.getOptions().stream().map(QuestionOption::getId).collect(Collectors.toSet());
        if (!valid.containsAll(selected)) {
            context.add(field + ".selectedOptionIds", "Option does not belong to this question");
        }
    }

    private void noOptions(String field, Set<UUID> selected, String message, ValidationContext context) {
        if (!selected.isEmpty()) {
            context.add(field + ".selectedOptionIds", message);
        }
    }

    private void noText(String field, boolean hasText, ValidationContext context) {
        if (hasText) {
            context.add(field + ".text", "Text is not allowed for this question type");
        }
    }

    private void maxLength(String field, String text, int max, ValidationContext context) {
        if (text != null && text.length() > max) {
            context.add(field + ".text", "Must not exceed " + max + " characters");
        }
    }
}
