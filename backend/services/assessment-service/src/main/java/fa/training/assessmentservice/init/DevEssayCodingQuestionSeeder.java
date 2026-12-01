package fa.training.assessmentservice.init;

import fa.training.assessmentservice.domain.CodingLanguageTemplate;
import fa.training.assessmentservice.domain.CodingQuestionSettings;
import fa.training.assessmentservice.domain.CodingTestCase;
import fa.training.assessmentservice.domain.EssayQuestionSettings;
import fa.training.assessmentservice.domain.Question;
import fa.training.assessmentservice.domain.QuestionBank;
import fa.training.assessmentservice.domain.QuestionRevision;
import fa.training.assessmentservice.domain.Tag;
import fa.training.assessmentservice.domain.TagGroup;
import fa.training.assessmentservice.enums.QuestionBankStatus;
import fa.training.assessmentservice.enums.QuestionEnums.CatalogStatus;
import fa.training.assessmentservice.enums.QuestionEnums.CodingLanguage;
import fa.training.assessmentservice.enums.QuestionEnums.CodingTestCaseVisibility;
import fa.training.assessmentservice.enums.QuestionEnums.Difficulty;
import fa.training.assessmentservice.enums.QuestionEnums.EssaySubmissionMode;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionStatus;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.repository.QuestionBankRepository;
import fa.training.assessmentservice.repository.QuestionRepository;
import fa.training.assessmentservice.repository.TagGroupRepository;
import fa.training.assessmentservice.repository.TagRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Component
@Profile("dev")
@ConditionalOnProperty(prefix = "app.seed.essay-coding-questions", name = "enabled", havingValue = "true")
@Order(3)
@RequiredArgsConstructor
public class DevEssayCodingQuestionSeeder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DevEssayCodingQuestionSeeder.class);
    private static final int QUESTIONS_PER_BANK = 10;

    private static final List<EssayBankSeed> ESSAY_BANKS = List.of(
            essayBank("Problem Solving Essays", "Problem-solving strategies", outcome("Problem Solving"), concept("Algorithms"), outcome("Design")),
            essayBank("Java OOP Essays", "Object-oriented design in Java", language("Java"), concept("OOP"), outcome("Design")),
            essayBank("Data Structure Essays", "Data structures and their trade-offs", concept("Data Structures"), concept("Algorithms"), outcome("Problem Solving")),
            essayBank("Algorithm Analysis Essays", "Algorithm analysis and optimization", concept("Algorithms"), outcome("Problem Solving"), outcome("Design")),
            essayBank("Database Design Essays", "Relational database design", concept("Database"), language("SQL"), outcome("Design")),
            essayBank("Web Development Essays", "Frontend architecture and web interfaces", web("HTML"), web("CSS"), web("React")),
            essayBank("API Design Essays", "REST API design and implementation", web("REST API"), web("Spring Boot"), outcome("Design")),
            essayBank("Software Testing Essays", "Testing strategies and quality practices", outcome("Testing"), outcome("Debugging"), outcome("Code Quality")),
            essayBank("Secure Software Essays", "Secure software development", web("REST API"), outcome("Testing"), outcome("Code Quality")),
            essayBank("Software Architecture Essays", "Software architecture and system design", outcome("Design"), concept("Database"), concept("Concurrency"))
    );

    private static final List<CodingBankSeed> CODING_BANKS = List.of(
            codingBank("Java Math Coding", "Programming Languages", "Java", "Learning Outcomes", "Problem Solving"),
            codingBank("Java String Coding", "Programming Languages", "Java", "Learning Outcomes", "Code Quality"),
            codingBank("Java Array Coding", "Programming Languages", "Java", "Computer Science Concepts", "Data Structures"),
            codingBank("Python Fundamentals Coding", "Programming Languages", "Python", "Learning Outcomes", "Problem Solving"),
            codingBank("Python Data Coding", "Programming Languages", "Python", "Computer Science Concepts", "Data Structures"),
            codingBank("Algorithm Coding Challenges", "Computer Science Concepts", "Algorithms", "Learning Outcomes", "Problem Solving"),
            codingBank("Data Structure Coding Challenges", "Computer Science Concepts", "Data Structures", "Computer Science Concepts", "Algorithms"),
            codingBank("SQL Coding Challenges", "Programming Languages", "SQL", "Computer Science Concepts", "Database"),
            codingBank("Web Developer Coding", "Web Development", "React", "Programming Languages", "JavaScript"),
            codingBank("Backend API Coding", "Web Development", "REST API", "Web Development", "Spring Boot")
    );

    private static final List<EssayPrompt> ESSAY_PROMPTS = List.of(
            new EssayPrompt("Explain the core principles of %s and how they influence software design."),
            new EssayPrompt("Compare two approaches to %s and discuss their trade-offs."),
            new EssayPrompt("Analyze common failure cases in %s and explain how you would prevent them."),
            new EssayPrompt("Describe how you would test a system built around %s, including edge cases."),
            new EssayPrompt("Explain how %s affects application performance and scalability."),
            new EssayPrompt("Discuss how to make a solution involving %s easier to maintain and extend."),
            new EssayPrompt("Describe a practical use case for %s and outline a suitable implementation."),
            new EssayPrompt("Analyze security or reliability risks related to %s and propose mitigations."),
            new EssayPrompt("Explain how you would debug a problem involving %s and verify the fix."),
            new EssayPrompt("Design a small project that uses %s. Describe its components and justify your choices.")
    );

    private static final List<CodingTask> CODING_TASKS = List.of(
            new CodingTask("Sum two integers", "Read two integers and print their sum.", "Two integers separated by a space.", "Print one integer: the sum of the inputs.", "3 5", "8", "-4 11", "7", "0 <= |a|, |b| <= 1,000,000"),
            new CodingTask("Subtract two integers", "Read two integers a and b and print a - b.", "Two integers a and b separated by a space.", "Print the value of a - b.", "20 8", "12", "5 19", "-14", "-1,000,000 <= a, b <= 1,000,000"),
            new CodingTask("Multiply two integers", "Read two integers and print their product.", "Two integers separated by a space.", "Print one integer: the product.", "7 6", "42", "-3 9", "-27", "-10,000 <= a, b <= 10,000"),
            new CodingTask("Classify an integer", "Read an integer and print Even if it is divisible by 2, otherwise print Odd.", "One integer n.", "Print Even or Odd.", "9", "Odd", "24", "Even", "-1,000,000 <= n <= 1,000,000"),
            new CodingTask("Find the largest of three", "Read three integers and print the largest value.", "Three integers separated by spaces.", "Print the largest integer.", "3 9 5", "9", "-2 -8 -4", "-2", "-1,000,000 <= each value <= 1,000,000"),
            new CodingTask("Calculate a factorial", "Read a non-negative integer n and print n factorial.", "One integer n.", "Print n!; define 0! as 1.", "5", "120", "0", "1", "0 <= n <= 12"),
            new CodingTask("Check for a prime number", "Read an integer n and print true if n is prime, otherwise print false.", "One integer n.", "Print true or false in lowercase.", "17", "true", "1", "false", "0 <= n <= 1,000,000"),
            new CodingTask("Reverse a line", "Read one line of text and print its characters in reverse order.", "One line of text.", "Print the reversed line.", "codex", "xedoc", "hello world", "dlrow olleh", "The line contains at most 1,000 characters"),
            new CodingTask("Check a palindrome", "Read one line and print true if it reads the same forward and backward, otherwise print false. Compare characters exactly.", "One line containing letters or digits.", "Print true or false in lowercase.", "level", "true", "programming", "false", "The line contains at most 1,000 characters"),
            new CodingTask("Sum an integer array", "Read n followed by n integers and print their sum.", "The first line contains n. The second line contains n integers.", "Print one integer: the sum of the array.", "4\n1 2 3 4", "10", "3\n-5 2 10", "7", "1 <= n <= 10,000; -1,000,000 <= values <= 1,000,000")
    );

    private final QuestionBankRepository banks;
    private final QuestionRepository questions;
    private final TagGroupRepository tagGroups;
    private final TagRepository tags;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        log.info("Starting essay and coding seeder: {} essay banks and {} coding banks.", ESSAY_BANKS.size(), CODING_BANKS.size());
        List<Question> candidates = new ArrayList<>(ESSAY_BANKS.size() * QUESTIONS_PER_BANK
                + CODING_BANKS.size() * QUESTIONS_PER_BANK);
        List<String> contents = new ArrayList<>(candidates.size());
        Set<String> generatedContents = new HashSet<>();

        for (EssayBankSeed seed : ESSAY_BANKS) {
            QuestionBank bank = findOrCreateBank(seed.name(), seed.description(), QuestionType.ESSAY, seed.tags());
            for (int index = 0; index < QUESTIONS_PER_BANK; index++) {
                String content = essayContent(seed, index);
                addCandidate(candidates, contents, generatedContents,
                        createEssayQuestion(bank, index, content), content);
            }
            log.info("Prepared essay bank: {}.", seed.name());
        }

        for (CodingBankSeed seed : CODING_BANKS) {
            QuestionBank bank = findOrCreateBank(seed.name(), "Coding exercises: " + seed.name(), QuestionType.CODING, seed.tags());
            for (int index = 0; index < QUESTIONS_PER_BANK; index++) {
                CodingTask task = CODING_TASKS.get(index);
                String content = codingContent(seed, index, task);
                addCandidate(candidates, contents, generatedContents,
                        createCodingQuestion(bank, index, task, content), content);
            }
            log.info("Prepared coding bank: {}.", seed.name());
        }

        Set<String> existingContents = new HashSet<>(questions.findExistingQuestionContents(contents));
        List<Question> missingQuestions = candidates.stream()
                .filter(question -> !existingContents.contains(question.getRevisions().get(0).getContent()))
                .toList();
        questions.saveAll(missingQuestions);
        log.info("Essay and coding seeder completed: added {} of {} planned questions.", missingQuestions.size(), candidates.size());
    }

    private QuestionBank findOrCreateBank(String name, String description, QuestionType type, List<TagReference> references) {
        for (int suffix = 0; suffix < 100; suffix++) {
            String candidateName = suffix == 0 ? name : name + " (Seed " + suffix + ")";
            String normalizedName = normalize(candidateName);
            var existing = banks.findFirstByNormalizedName(normalizedName);
            if (existing.isPresent()) {
                QuestionBank bank = existing.get();
                if (bank.getQuestionType() == type
                        && bank.getStatus() != QuestionBankStatus.ARCHIVED
                        && bank.getStatus() != QuestionBankStatus.DELETED) {
                    bank.getTags().addAll(resolveTags(references));
                    return banks.save(bank);
                }
                continue;
            }

            QuestionBank bank = new QuestionBank();
            bank.setName(candidateName);
            bank.setNormalizedName(normalizedName);
            bank.setDescription(description);
            bank.setQuestionType(type);
            bank.setStatus(QuestionBankStatus.PUBLISHED);
            bank.setShared(true);
            bank.getTags().addAll(resolveTags(references));
            return banks.save(bank);
        }
        throw new IllegalStateException("Could not find a reusable " + type + " question bank for " + name);
    }

    private Set<Tag> resolveTags(List<TagReference> references) {
        Set<Tag> resolved = new HashSet<>();
        for (TagReference reference : references) {
            TagGroup group = tagGroups.findByNormalizedName(normalize(reference.groupName()))
                    .filter(candidate -> candidate.getStatus() == CatalogStatus.ACTIVE)
                    .orElseThrow(() -> new IllegalStateException("Question tag group is missing: " + reference.groupName()));
            Tag tag = tags.findFirstByGroupIdAndNameIgnoreCase(group.getId(), reference.name())
                    .filter(candidate -> candidate.getStatus() == CatalogStatus.ACTIVE)
                    .orElseThrow(() -> new IllegalStateException(
                            "Question tag is missing: " + reference.groupName() + " / " + reference.name()));
            resolved.add(tag);
        }
        return resolved;
    }

    private Question createEssayQuestion(QuestionBank bank, int index, String content) {
        Question question = createQuestion(bank, QuestionType.ESSAY, index);
        QuestionRevision revision = createRevision(question, content, QuestionType.ESSAY);
        revision.setContentFormat("MARKDOWN");
        revision.setExplanation("A strong response should use accurate technical terminology, explain trade-offs, and support claims with a concrete example.");
        revision.setMinWords(100);
        revision.setMaxWords(800);

        EssayQuestionSettings settings = new EssayQuestionSettings();
        settings.setRevision(revision);
        settings.setAllowedSubmissionModes(new LinkedHashSet<>(Set.of(EssaySubmissionMode.TEXT)));
        settings.setAllowedFileExtensions(new LinkedHashSet<>());
        revision.setEssaySettings(settings);
        question.getRevisions().add(revision);
        return question;
    }

    private Question createCodingQuestion(QuestionBank bank, int index, CodingTask task, String content) {
        Question question = createQuestion(bank, QuestionType.CODING, index);
        QuestionRevision revision = createRevision(question, content, QuestionType.CODING);
        revision.setContentFormat("MARKDOWN");
        revision.setExplanation("The solution should read the specified input, handle the stated constraints, and print only the required output.");

        CodingQuestionSettings settings = new CodingQuestionSettings();
        settings.setRevision(revision);
        settings.setInputDescription(task.inputDescription());
        settings.setOutputDescription(task.outputDescription());
        settings.setConstraints(task.constraints());
        settings.setTimeLimitMs(2000);
        settings.setMemoryLimitMb(256);
        settings.setNetworkAccessAllowed(false);
        settings.setFileSystemAccessAllowed(false);
        settings.setProcessLimit(1);
        addLanguage(settings, CodingLanguage.JAVA,
                "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws Exception {\n        // Read input and print the required result.\n    }\n}");
        addLanguage(settings, CodingLanguage.PYTHON,
                "import sys\n\ndef main():\n    data = sys.stdin.read()\n    # Read input and print the required result.\n\nif __name__ == \"__main__\":\n    main()\n");
        addTestCase(settings, CodingTestCaseVisibility.SAMPLE, task.sampleInput(), task.sampleOutput(), new BigDecimal("2"), 0);
        addTestCase(settings, CodingTestCaseVisibility.HIDDEN, task.hiddenInput(), task.hiddenOutput(), new BigDecimal("8"), 1);
        revision.setCodingSettings(settings);
        question.getRevisions().add(revision);
        return question;
    }

    private Question createQuestion(QuestionBank bank, QuestionType type, int index) {
        Question question = new Question();
        question.setBank(bank);
        question.setType(type);
        question.setDifficulty(index < 4 ? Difficulty.EASY : index < 8 ? Difficulty.MEDIUM : Difficulty.HARD);
        question.setStatus(QuestionStatus.ACTIVE);
        question.setCurrentRevisionNumber(1);
        return question;
    }

    private QuestionRevision createRevision(Question question, String content, QuestionType type) {
        QuestionRevision revision = new QuestionRevision();
        revision.setQuestion(question);
        revision.setRevisionNumber(1);
        revision.setContent(content);
        revision.setSearchText(content.toLowerCase(Locale.ROOT));
        revision.setType(type);
        revision.setDifficulty(question.getDifficulty());
        revision.setPoints(BigDecimal.TEN);
        revision.setEstimatedDurationSeconds(type == QuestionType.ESSAY ? 1200 : 300);
        return revision;
    }

    private void addLanguage(CodingQuestionSettings settings, CodingLanguage language, String starterCode) {
        CodingLanguageTemplate template = new CodingLanguageTemplate();
        template.setSettings(settings);
        template.setLanguage(language);
        template.setStarterCode(starterCode);
        settings.getLanguages().add(template);
    }

    private void addTestCase(CodingQuestionSettings settings, CodingTestCaseVisibility visibility,
                             String input, String output, BigDecimal points, int order) {
        CodingTestCase testCase = new CodingTestCase();
        testCase.setSettings(settings);
        testCase.setVisibility(visibility);
        testCase.setInputData(input);
        testCase.setExpectedOutput(output);
        testCase.setPoints(points);
        testCase.setOrderIndex(order);
        settings.getTestCases().add(testCase);
    }

    private void addCandidate(List<Question> candidates, List<String> contents, Set<String> generatedContents,
                              Question question, String content) {
        if (!generatedContents.add(content)) throw new IllegalStateException("Duplicate question generated: " + content);
        candidates.add(question);
        contents.add(content);
    }

    private String essayContent(EssayBankSeed bank, int index) {
        String prompt = ESSAY_PROMPTS.get(index).template().formatted(bank.subject());
        return "Essay prompt " + (index + 1) + " for " + bank.name() + ":\n\n" + prompt
                + " Support your response with a concrete example and explain the trade-offs behind your recommendations.";
    }

    private String codingContent(CodingBankSeed bank, int index, CodingTask task) {
        return "# " + task.title() + "\n\n" + task.description()
                + "\n\nThis is exercise " + (index + 1) + " in the " + bank.name() + " question bank.\n\n"
                + "### Input\n" + task.inputDescription() + "\n\n### Output\n" + task.outputDescription()
                + "\n\n### Constraints\n" + task.constraints();
    }

    private String normalize(String value) {
        return value.strip().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    private static EssayBankSeed essayBank(String name, String subject, TagReference... tags) {
        return new EssayBankSeed(name, "Essay questions about " + subject, subject, List.of(tags));
    }

    private static CodingBankSeed codingBank(String name, String firstGroup, String firstTag, String secondGroup, String secondTag) {
        return new CodingBankSeed(name, List.of(new TagReference(firstGroup, firstTag), new TagReference(secondGroup, secondTag)));
    }

    private static TagReference language(String name) {
        return new TagReference("Programming Languages", name);
    }

    private static TagReference web(String name) {
        return new TagReference("Web Development", name);
    }

    private static TagReference concept(String name) {
        return new TagReference("Computer Science Concepts", name);
    }

    private static TagReference outcome(String name) {
        return new TagReference("Learning Outcomes", name);
    }

    private record EssayBankSeed(String name, String description, String subject, List<TagReference> tags) {}

    private record CodingBankSeed(String name, List<TagReference> tags) {}

    private record TagReference(String groupName, String name) {}

    private record EssayPrompt(String template) {}

    private record CodingTask(String title, String description, String inputDescription, String outputDescription,
                              String sampleInput, String sampleOutput, String hiddenInput, String hiddenOutput,
                              String constraints) {}
}
