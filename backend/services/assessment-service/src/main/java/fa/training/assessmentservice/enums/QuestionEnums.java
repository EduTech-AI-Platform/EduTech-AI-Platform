package fa.training.assessmentservice.enums;

public final class QuestionEnums {
    private QuestionEnums() {
    }

    public enum QuestionType {QUIZ, ESSAY, CODING}

    public enum EssaySubmissionMode {TEXT, FILE, URL}

    public enum CodingLanguage {JAVA, CPP, PYTHON}

    public enum CodingTestCaseVisibility {SAMPLE, HIDDEN}

    public enum QuizType {SINGLE_CHOICE, MULTIPLE_CHOICE, TRUE_FALSE, SHORT_ANSWER}

    public enum Difficulty {EASY, MEDIUM, HARD}

    public enum QuestionStatus {ACTIVE, ARCHIVED}

    public enum CatalogStatus {ACTIVE, ARCHIVED}

    public enum TagCategory {TECHNOLOGY, CONCEPT, COURSE, LEARNING_OUTCOME}
}
