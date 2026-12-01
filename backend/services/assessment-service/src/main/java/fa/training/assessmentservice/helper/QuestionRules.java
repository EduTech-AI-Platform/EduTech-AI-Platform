package fa.training.assessmentservice.helper;

import fa.training.assessmentservice.dto.*;
import fa.training.assessmentservice.dto.QuestionDtos.*;
import fa.training.assessmentservice.enums.QuestionEnums.*;
import fa.training.assessmentservice.exception.*;
import org.springframework.stereotype.Component;
import java.math.BigDecimal;
import org.springframework.data.domain.*;
import java.text.Normalizer;
import java.util.*;

@Component
public class QuestionRules {
    public void validate(QuestionDTO request, boolean activating) {
        var errors = new ArrayList<FieldError>();
        if (request == null) throw new BadRequestException("Request is required");
        required(errors, "bankId", request.getBankId());
        required(errors, "type", request.getType());
        required(errors, "difficulty", request.getDifficulty());
        text(errors, "content", request.getContent(), 1, 10000);
        if (request.getExplanation() != null && request.getExplanation().length() > 10000)
            error(errors, "explanation", "size", "Must not exceed 10000 characters");
        if (request.getPoints() == null || request.getPoints().compareTo(new BigDecimal("0.25")) < 0
                || request.getPoints().compareTo(new BigDecimal("100")) > 0 || request.getPoints().stripTrailingZeros().scale() > 2)
            error(errors, "points", "range", "Must be 0.25 to 100 with at most two decimal places");
        if (request.getEstimatedDurationSeconds() != null
                && (request.getEstimatedDurationSeconds() < 10 || request.getEstimatedDurationSeconds() > 7200))
            error(errors, "estimatedDurationSeconds", "range", "Must be 10 to 7200 seconds");
        if (request.getContentFormat() != null && !Set.of("TEXT", "MARKDOWN").contains(request.getContentFormat()))
            error(errors, "contentFormat", "unsupported", "Supported formats are TEXT and MARKDOWN");
        var options = request.getOptions() == null ? List.<QuestionOptionDTO>of() : request.getOptions();
        if (request.getType() == QuestionType.QUIZ) {
            required(errors, "quizType", request.getQuizType());
            if (request.getQuizType() != QuizType.SHORT_ANSWER && (options.size() < 2 || options.size() > 10))
                error(errors, "options", "size", "Use 2 to 10 options");
            int correct = 0;
            var seenOptions = new HashMap<String, Integer>();
            for (int i = 0; i < options.size(); i++) {
                var option = options.get(i);
                if (option == null) { error(errors, "options[" + i + "]", "required", "Option is required"); continue; }
                text(errors, "options[" + i + "].content", option.getContent(), 1, 2000);
                if (option.getContent() != null && !option.getContent().isBlank()) {
                    var normalizedOption = option.getContent().strip().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
                    var previousIndex = seenOptions.putIfAbsent(normalizedOption, i);
                    if (previousIndex != null)
                        error(errors, "options[" + i + "].content", "duplicate", "Option duplicates options[" + previousIndex + "]");
                }
                required(errors, "options[" + i + "].isCorrect", option.getIsCorrect());
                if (Boolean.TRUE.equals(option.getIsCorrect())) correct++;
            }
            if (request.getQuizType() == QuizType.SINGLE_CHOICE || request.getQuizType() == QuizType.TRUE_FALSE) {
                if (correct > 1 || activating && correct != 1)
                    error(errors, "options", "correct_count", "Exactly one correct answer is required when active");
            } else if (request.getQuizType() == QuizType.MULTIPLE_CHOICE && activating && correct < 1) {
                error(errors, "options", "correct_count", "At least one correct answer is required");
            }
            if (request.getQuizType() == QuizType.TRUE_FALSE
                    && (options.size() != 2 || options.get(0) == null || options.get(1) == null
                    || !Set.of("true", "false").equals(new HashSet<>(options.stream()
                        .filter(Objects::nonNull).map(o -> o.getContent() == null ? "" : o.getContent().strip().toLowerCase(Locale.ROOT)).toList()))))
                error(errors, "options", "true_false", "Use exactly two options: True and False");
            if (request.getQuizType() == QuizType.SHORT_ANSWER) {
                if (!options.isEmpty()) error(errors, "options", "not_allowed", "Short-answer questions cannot have options");
                if (request.getAnswer() == null || request.getAnswer().isBlank()) {
                    if (activating) error(errors, "answer", "required", "An answer is required when active");
                } else text(errors, "answer", request.getAnswer(), 1, 2000);
            } else if (request.getAnswer() != null) {
                error(errors, "answer", "not_allowed", "Answer is only allowed for short-answer questions");
            }
            if (request.getMinWords() != null || request.getMaxWords() != null || request.getRubricId() != null
                    || request.getEssayConfig() != null || request.getCodingConfig() != null)
                error(errors, "essay", "not_allowed", "Essay settings are not allowed for quiz questions");
        } else if (request.getType() == QuestionType.ESSAY) {
            if (request.getQuizType() != null || !options.isEmpty() || request.getAnswer() != null || request.getCodingConfig() != null)
                error(errors, "options", "not_allowed", "Essay questions cannot have quiz options");
            int min = request.getMinWords() == null ? 0 : request.getMinWords();
            int max = request.getMaxWords() == null ? 10000 : request.getMaxWords();
            if (min < 0 || max > 10000 || min > max)
                error(errors, "minWords", "range", "Require 0 <= minWords <= maxWords <= 10000");
            validateEssayConfig(request.getEssayConfig(), errors);
        } else if (request.getType() == QuestionType.CODING) {
            if (request.getQuizType() != null || !options.isEmpty() || request.getAnswer() != null
                    || request.getMinWords() != null || request.getMaxWords() != null || request.getEssayConfig() != null)
                error(errors, "codingConfig", "not_allowed", "Coding questions cannot have quiz or essay settings");
            validateCodingConfig(request.getCodingConfig(), request.getPoints(), activating, errors);
        }
        reject(errors);
    }

    private void validateEssayConfig(EssayQuestionConfigDTO config, List<FieldError> errors) {
        if (config == null) return;
        if (config.getAllowedSubmissionModes() == null || config.getAllowedSubmissionModes().isEmpty()) {
            error(errors, "essayConfig.allowedSubmissionModes", "required", "Choose at least one submission mode");
            return;
        }
        boolean allowsFile = config.getAllowedSubmissionModes().contains(EssaySubmissionMode.FILE);
        var extensions = config.getAllowedFileExtensions() == null ? Set.<String>of() : config.getAllowedFileExtensions();
        if (allowsFile) {
            if (extensions.isEmpty() || extensions.size() > 10 || extensions.stream().anyMatch(extension ->
                    extension == null || !extension.matches("\\.?[A-Za-z0-9]{1,10}")))
                error(errors, "essayConfig.allowedFileExtensions", "invalid", "Provide 1 to 10 valid file extensions when FILE is allowed");
            if (config.getMaxFileSizeBytes() == null || config.getMaxFileSizeBytes() < 1024
                    || config.getMaxFileSizeBytes() > 50L * 1024 * 1024)
                error(errors, "essayConfig.maxFileSizeBytes", "range", "File size limit must be between 1 KB and 50 MB");
        } else if (!extensions.isEmpty() || config.getMaxFileSizeBytes() != null) {
            error(errors, "essayConfig", "not_allowed", "File constraints require FILE submission mode");
        }
    }

    private void validateCodingConfig(CodingQuestionConfigDTO config, BigDecimal questionPoints,
                                      boolean activating, List<FieldError> errors) {
        if (config == null) {
            error(errors, "codingConfig", "required", "Coding question configuration is required");
            return;
        }
        if (config.getInputDescription() != null && config.getInputDescription().length() > 10000)
            error(errors, "codingConfig.inputDescription", "size", "Must not exceed 10000 characters");
        if (config.getOutputDescription() != null && config.getOutputDescription().length() > 10000)
            error(errors, "codingConfig.outputDescription", "size", "Must not exceed 10000 characters");
        if (config.getConstraints() != null && config.getConstraints().length() > 10000)
            error(errors, "codingConfig.constraints", "size", "Must not exceed 10000 characters");
        if (config.getTimeLimitMs() == null || config.getTimeLimitMs() < 100 || config.getTimeLimitMs() > 30000)
            error(errors, "codingConfig.timeLimitMs", "range", "Time limit must be 100 to 30000 milliseconds");
        if (config.getMemoryLimitMb() == null || config.getMemoryLimitMb() < 16 || config.getMemoryLimitMb() > 2048)
            error(errors, "codingConfig.memoryLimitMb", "range", "Memory limit must be 16 to 2048 MB");
        if (config.getProcessLimit() != null && (config.getProcessLimit() < 1 || config.getProcessLimit() > 16))
            error(errors, "codingConfig.processLimit", "range", "Process limit must be 1 to 16");

        var languages = config.getLanguages() == null ? List.<CodingLanguageConfigDTO>of() : config.getLanguages();
        if (languages.isEmpty() || languages.size() > CodingLanguage.values().length)
            error(errors, "codingConfig.languages", "size", "Choose at least one supported language");
        var selectedLanguages = new HashSet<CodingLanguage>();
        for (int i = 0; i < languages.size(); i++) {
            var language = languages.get(i);
            if (language == null || language.getLanguage() == null) {
                error(errors, "codingConfig.languages[" + i + "].language", "required", "Language is required");
                continue;
            }
            if (!selectedLanguages.add(language.getLanguage()))
                error(errors, "codingConfig.languages[" + i + "].language", "duplicate", "Language can only be selected once");
            if (language.getStarterCode() != null && language.getStarterCode().length() > 30000)
                error(errors, "codingConfig.languages[" + i + "].starterCode", "size", "Starter code must not exceed 30000 characters");
        }

        var cases = config.getTestCases() == null ? List.<CodingTestCaseDTO>of() : config.getTestCases();
        if (cases.size() > 100) error(errors, "codingConfig.testCases", "size", "A question can have at most 100 test cases");
        long samples = 0;
        long hidden = 0;
        BigDecimal totalCasePoints = BigDecimal.ZERO;
        boolean hasValidCasePoints = true;
        for (int i = 0; i < cases.size(); i++) {
            var testCase = cases.get(i);
            if (testCase == null) {
                error(errors, "codingConfig.testCases[" + i + "]", "required", "Test case is required");
                continue;
            }
            if (testCase.getVisibility() == CodingTestCaseVisibility.SAMPLE) samples++;
            if (testCase.getVisibility() == CodingTestCaseVisibility.HIDDEN) hidden++;
            if (testCase.getVisibility() == null)
                error(errors, "codingConfig.testCases[" + i + "].visibility", "required", "Choose Sample or Hidden");
            text(errors, "codingConfig.testCases[" + i + "].input", testCase.getInput(), activating ? 1 : 0, 50000);
            text(errors, "codingConfig.testCases[" + i + "].expectedOutput", testCase.getExpectedOutput(), activating ? 1 : 0, 50000);
            if (testCase.getPoints() == null || testCase.getPoints().compareTo(BigDecimal.ZERO) < 0
                    || testCase.getPoints().compareTo(new BigDecimal("100")) > 0
                    || testCase.getPoints().stripTrailingZeros().scale() > 2) {
                error(errors, "codingConfig.testCases[" + i + "].points", "range", "Points must be 0 to 100 with at most two decimals");
                hasValidCasePoints = false;
            } else {
                totalCasePoints = totalCasePoints.add(testCase.getPoints());
            }
        }
        if (hasValidCasePoints && questionPoints != null && totalCasePoints.compareTo(questionPoints) != 0)
            error(errors, "codingConfig.testCases", "points_total",
                    "The sum of test case points must equal the question points (" + questionPoints.toPlainString() + ")");
        if (activating && samples == 0)
            error(errors, "codingConfig.testCases", "sample_required", "At least one sample test case is required when active");
        if (activating && hidden == 0)
            error(errors, "codingConfig.testCases", "hidden_required", "At least one hidden test case is required when active");
    }
    public void version(Long expected, Long actual) {
        if (expected == null) throw invalid("expectedLockVersion is required",
            List.of(new FieldError("expectedLockVersion", "required", "Reload the resource and send its lockVersion")));
        if (!Objects.equals(expected, actual)) throw new BadRequestException("Resource changed; reload before retrying");
    }
    public static String normalize(String value) {
        return QuestionSpecification.normalize(value);
    }
    public static void required(List<FieldError> errors, String field, Object value) {
        if (value == null) error(errors, field, "required", "Value is required");
    }
    public static void text(List<FieldError> errors, String field, String value, int min, int max) {
        if (value == null || value.strip().length() < min || value.length() > max)
            error(errors, field, "size", "Length must be " + min + " to " + max);
    }
    public static void error(List<FieldError> errors, String field, String code, String message) {
        errors.add(new FieldError(field, code, message));
    }
    public static void reject(List<FieldError> errors) {
        if (!errors.isEmpty()) throw invalid("Question data is invalid", errors);
    }

    public static BusinessValidationException invalid(String message) {
        return new BusinessValidationException(Map.of("request", List.of(message)));
    }

    public static BusinessValidationException invalid(String message, List<FieldError> errors) {
        var grouped = new LinkedHashMap<String, List<String>>();
        for (var error : errors) grouped.computeIfAbsent(error.field(), key -> new ArrayList<>()).add(error.message());
        if (grouped.isEmpty()) grouped.put("request", List.of(message));
        return new BusinessValidationException(grouped);
    }

    public static List<FieldError> fieldErrors(BusinessValidationException exception) {
        var errors = new ArrayList<FieldError>();
        exception.getErrors().forEach((field, messages) -> messages.forEach(message ->
            errors.add(new FieldError(field, "invalid", message))));
        return errors;
    }

    public static Pageable page(Pageable input) {
        var allowed = Set.of("name", "createdAt", "updatedAt", "id");
        if (input.getPageSize() > 100 || input.getSort().stream().anyMatch(o -> !allowed.contains(o.getProperty())))
            throw new BadRequestException("Page size must not exceed 100 and sort field must be allowed");
        return PageRequest.of(input.getPageNumber(), input.getPageSize(),
            input.getSort().isUnsorted() ? Sort.by(Sort.Direction.DESC, "updatedAt").and(Sort.by("id")) : input.getSort().and(Sort.by("id")));
    }
}
