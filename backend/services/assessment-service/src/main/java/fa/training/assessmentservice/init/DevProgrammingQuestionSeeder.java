package fa.training.assessmentservice.init;

import fa.training.assessmentservice.domain.Question;
import fa.training.assessmentservice.domain.QuestionBank;
import fa.training.assessmentservice.domain.QuestionOption;
import fa.training.assessmentservice.domain.QuestionRevision;
import fa.training.assessmentservice.domain.Tag;
import fa.training.assessmentservice.domain.TagGroup;
import fa.training.assessmentservice.enums.QuestionBankStatus;
import fa.training.assessmentservice.enums.QuestionEnums.CatalogStatus;
import fa.training.assessmentservice.enums.QuestionEnums.Difficulty;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionStatus;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.enums.QuestionEnums.QuizType;
import fa.training.assessmentservice.repository.QuestionBankRepository;
import fa.training.assessmentservice.repository.QuestionRepository;
import fa.training.assessmentservice.repository.TagGroupRepository;
import fa.training.assessmentservice.repository.TagRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Component
@Profile("dev")
@ConditionalOnProperty(prefix = "app.seed.programming-questions", name = "enabled", havingValue = "true")
@Order(2)
@RequiredArgsConstructor
public class DevProgrammingQuestionSeeder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DevProgrammingQuestionSeeder.class);

    private static final int TOTAL_QUESTIONS = 1000;
    private static final int BANK_COUNT = 30;
    private static final int BASE_QUESTIONS_PER_BANK = TOTAL_QUESTIONS / BANK_COUNT;
    private static final int BANKS_WITH_EXTRA_QUESTION = TOTAL_QUESTIONS % BANK_COUNT;
    private static final List<BankSeed> BANKS = List.of(
            new BankSeed("Programming Fundamentals", "Core programming concepts", refs(concept("OOP"), concept("Data Structures"), outcome("Problem Solving"))),
            new BankSeed("Java Basics", "Essential Java language concepts", refs(language("Java"), outcome("Problem Solving"))),
            new BankSeed("Java OOP", "Object-oriented programming with Java", refs(language("Java"), concept("OOP"), outcome("Design"))),
            new BankSeed("Java Collections", "Java collections and data structures", refs(language("Java"), concept("Data Structures"), concept("Algorithms"))),
            new BankSeed("Java Exceptions", "Exception handling in Java", refs(language("Java"), outcome("Debugging"), outcome("Testing"))),
            new BankSeed("Spring Boot Basics", "Core Spring Boot concepts", refs(web("Spring Boot"), language("Java"), web("REST API"))),
            new BankSeed("Python Basics", "Essential Python language concepts", refs(language("Python"), outcome("Problem Solving"))),
            new BankSeed("Python Data Structures", "Python data structures", refs(language("Python"), concept("Data Structures"), concept("Algorithms"))),
            new BankSeed("JavaScript Fundamentals", "Core JavaScript concepts", refs(language("JavaScript"), web("React"), outcome("Code Quality"))),
            new BankSeed("TypeScript", "TypeScript language and type safety", refs(language("JavaScript"), outcome("Code Quality"), outcome("Debugging"))),
            new BankSeed("HTML and CSS", "Web page structure and styling", refs(web("HTML"), web("CSS"), outcome("Design"))),
            new BankSeed("React Fundamentals", "Core React concepts", refs(web("React"), language("JavaScript"), outcome("Code Quality"))),
            new BankSeed("REST API Design", "REST API design principles", refs(web("REST API"), web("Spring Boot"), outcome("Design"))),
            new BankSeed("SQL Basics", "Fundamental SQL queries", refs(language("SQL"), concept("Database"), outcome("Problem Solving"))),
            new BankSeed("Database Design", "Relational database design", refs(concept("Database"), language("SQL"), outcome("Design"))),
            new BankSeed("Algorithms Basics", "Fundamental algorithms", refs(concept("Algorithms"), outcome("Problem Solving"))),
            new BankSeed("Sorting and Searching", "Sorting and searching algorithms", refs(concept("Algorithms"), concept("Data Structures"), outcome("Problem Solving"))),
            new BankSeed("Data Structures", "Common data structures", refs(concept("Data Structures"), concept("Algorithms"), concept("OOP"))),
            new BankSeed("Object Oriented Design", "Object-oriented software design", refs(concept("OOP"), outcome("Design"), outcome("Code Quality"))),
            new BankSeed("Clean Code", "Principles for readable and maintainable code", refs(outcome("Code Quality"), outcome("Design"), outcome("Testing"))),
            new BankSeed("Software Testing", "Software testing fundamentals", refs(outcome("Testing"), outcome("Debugging"), outcome("Code Quality"))),
            new BankSeed("Unit Testing", "Unit testing techniques", refs(outcome("Testing"), language("Java"), outcome("Code Quality"))),
            new BankSeed("Git Basics", "Version control with Git", refs(outcome("Code Quality"), outcome("Debugging"), outcome("Problem Solving"))),
            new BankSeed("Linux and Command Line", "Linux and command-line tools", refs(outcome("Problem Solving"), outcome("Debugging"), outcome("Code Quality"))),
            new BankSeed("Networking Basics", "Computer networking fundamentals", refs(web("REST API"), concept("Database"), outcome("Problem Solving"))),
            new BankSeed("Web Security", "Web application security", refs(web("REST API"), outcome("Testing"), outcome("Debugging"))),
            new BankSeed("Concurrency", "Concurrent programming concepts", refs(concept("Concurrency"), language("Java"), concept("Data Structures"))),
            new BankSeed("Cloud and DevOps", "Cloud computing and DevOps concepts", refs(web("REST API"), outcome("Code Quality"), outcome("Testing"))),
            new BankSeed("Design Patterns", "Common software design patterns", refs(outcome("Design"), concept("OOP"), outcome("Code Quality"))),
            new BankSeed("System Design", "Software system design concepts", refs(outcome("Design"), concept("Database"), web("REST API")))
    );

    private static final List<Concept> CONCEPTS = List.of(
            new Concept("variable", "A named storage location that holds a value."),
            new Concept("constant", "A name bound to a value that should not be reassigned."),
            new Concept("data type", "A classification that defines possible values and valid operations."),
            new Concept("integer", "A numeric type used to represent whole numbers."),
            new Concept("boolean", "A data type with the logical values true and false."),
            new Concept("string", "A data type that represents a sequence of characters."),
            new Concept("array", "An indexed collection that stores elements in ordered positions."),
            new Concept("function", "A reusable block of code that performs a task when called."),
            new Concept("parameter", "A variable declared by a function to receive input."),
            new Concept("argument", "A value passed to a function when it is called."),
            new Concept("return value", "The result a function sends back to its caller."),
            new Concept("conditional", "A control structure that selects a path based on a condition."),
            new Concept("loop", "A control structure that repeats a block of code."),
            new Concept("recursion", "A technique in which a function calls itself to solve smaller cases."),
            new Concept("scope", "The region of code where a name can be accessed."),
            new Concept("class", "A blueprint that defines data and behavior for objects."),
            new Concept("object", "An instance of a class that contains state and behavior."),
            new Concept("encapsulation", "The principle of hiding internal state and controlling access to it."),
            new Concept("inheritance", "A mechanism that lets a subclass extend a parent class."),
            new Concept("polymorphism", "The ability to use one interface with multiple implementations."),
            new Concept("abstraction", "Exposing essential behavior while hiding implementation details."),
            new Concept("interface", "A contract that specifies behaviors an implementing type must provide."),
            new Concept("method", "A function declared inside a class or object."),
            new Concept("constructor", "A special routine used to initialize a new object."),
            new Concept("overloading", "Declaring functions with the same name but different parameter lists."),
            new Concept("overriding", "Providing a new implementation of an inherited method."),
            new Concept("exception", "An event that interrupts the normal flow of program execution."),
            new Concept("try-catch", "A construct used to catch and handle exceptions."),
            new Concept("generic type", "A parameterized type that enables reusable, type-safe code."),
            new Concept("null reference", "A reference value that does not point to an object."),
            new Concept("list", "An ordered collection that can change size and supports indexed access."),
            new Concept("set", "A collection that does not store duplicate elements."),
            new Concept("map", "A collection of key-value pairs that supports lookup by key."),
            new Concept("stack", "A data structure that follows last-in, first-out order."),
            new Concept("queue", "A data structure that follows first-in, first-out order."),
            new Concept("linked list", "A sequence of nodes connected by references."),
            new Concept("binary tree", "A tree structure in which each node has at most two children."),
            new Concept("hash table", "A data structure that uses hashing for efficient key lookup."),
            new Concept("Big O", "A notation that describes how complexity grows with input size."),
            new Concept("binary search", "A search algorithm that repeatedly halves a sorted search range."),
            new Concept("bubble sort", "A sorting algorithm that swaps adjacent elements that are out of order."),
            new Concept("merge sort", "A sorting algorithm that divides, sorts, and merges smaller parts."),
            new Concept("quick sort", "A sorting algorithm that partitions values around a pivot."),
            new Concept("graph", "A structure consisting of vertices and edges that represent relationships."),
            new Concept("breadth-first search", "A graph traversal that visits vertices level by level."),
            new Concept("depth-first search", "A graph traversal that explores a branch before backtracking."),
            new Concept("SQL", "A language used to query and manipulate relational data."),
            new Concept("primary key", "A column or set of columns that uniquely identifies each table row."),
            new Concept("foreign key", "A constraint that references a key in another table."),
            new Concept("index", "An auxiliary structure that can speed up queries at a storage cost."),
            new Concept("JOIN", "An operation that combines rows from tables using a matching condition."),
            new Concept("normalization", "Organizing tables to reduce duplication and update anomalies."),
            new Concept("transaction", "A group of database operations treated as one unit of work."),
            new Concept("ACID", "The transaction properties of atomicity, consistency, isolation, and durability."),
            new Concept("NoSQL", "A category of databases that does not primarily use relational tables."),
            new Concept("HTTP", "A protocol for exchanging requests and responses on the web."),
            new Concept("REST", "An API design style based on resources and HTTP semantics."),
            new Concept("endpoint", "A specific API address that a client can send a request to."),
            new Concept("JSON", "A lightweight text format for exchanging structured data."),
            new Concept("status code", "An HTTP code that indicates the result of a request."),
            new Concept("GET", "An HTTP method commonly used to retrieve data."),
            new Concept("POST", "An HTTP method commonly used to submit data or create a resource."),
            new Concept("PUT", "An HTTP method commonly used to replace a resource representation."),
            new Concept("PATCH", "An HTTP method commonly used to partially update a resource."),
            new Concept("middleware", "A component that processes a request before or after a handler."),
            new Concept("HTML", "A markup language used to define the structure of web content."),
            new Concept("CSS", "A language used to describe the presentation and layout of web documents."),
            new Concept("DOM", "A tree model that represents a document in a browser."),
            new Concept("responsive design", "An approach that adapts an interface to different screen sizes."),
            new Concept("component", "A reusable unit of an interface with a defined responsibility."),
            new Concept("state", "Current data that affects an application's behavior or display."),
            new Concept("props", "Data passed to a React component by its parent component."),
            new Concept("virtual DOM", "A lightweight representation React uses to calculate interface updates."),
            new Concept("TypeScript", "A language that extends JavaScript with static types."),
            new Concept("type inference", "The compiler's ability to determine types from context."),
            new Concept("Git commit", "A recorded snapshot of changes in a repository's history."),
            new Concept("Git branch", "An independent line of development pointing to a sequence of commits."),
            new Concept("merge conflict", "A condition in which Git cannot automatically combine overlapping changes."),
            new Concept("pull request", "A request to review and merge changes from one branch into another."),
            new Concept("CI/CD", "Automation for integrating and delivering or deploying software."),
            new Concept("unit test", "A test that checks a small unit of code in isolation."),
            new Concept("integration test", "A test that checks how multiple components work together."),
            new Concept("mock", "A test double that replaces a dependency with controlled behavior."),
            new Concept("regression test", "A test that detects defects introduced by code changes."),
            new Concept("code coverage", "The proportion of code executed during a test run."),
            new Concept("debugging", "The process of finding and fixing defects in a program."),
            new Concept("compiler", "A program that translates source code into executable or intermediate code."),
            new Concept("interpreter", "A program that executes source code directly or statement by statement."),
            new Concept("API", "An interface that defines how software components communicate."),
            new Concept("dependency", "A library or component required by an application."),
            new Concept("dependency injection", "A technique that supplies dependencies from outside a component."),
            new Concept("design pattern", "A reusable solution to a recurring software design problem."),
            new Concept("singleton", "A pattern that provides a single shared instance of a class."),
            new Concept("factory pattern", "A pattern that delegates object creation to a dedicated method or object."),
            new Concept("observer pattern", "A pattern that notifies subscribers when a subject's state changes."),
            new Concept("thread", "The smallest sequence of execution scheduled by an operating system or runtime."),
            new Concept("race condition", "A defect where behavior depends on the timing of concurrent access."),
            new Concept("deadlock", "A state where processes wait indefinitely for resources held by one another."),
            new Concept("cache", "A temporary store that speeds up repeated data access."),
            new Concept("load balancer", "A component that distributes requests across multiple servers."),
            new Concept("Docker container", "An isolated runtime that packages an application and its dependencies."),
            new Concept("environment variable", "A configuration value provided to a process by its environment."),
            new Concept("authentication", "The process of verifying the identity of a user or system."),
            new Concept("authorization", "The process of determining what an authenticated identity may do."),
            new Concept("SQL injection", "A vulnerability that inserts malicious SQL through unsafe input handling.")
    );

    private final QuestionBankRepository banks;
    private final QuestionRepository questions;
    private final TagGroupRepository tagGroups;
    private final TagRepository tags;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        log.info("Starting programming question seeder: {} banks, {} planned questions.", BANK_COUNT, TOTAL_QUESTIONS);
        Set<String> generatedQuestions = new HashSet<>();
        List<Question> candidateQuestions = new ArrayList<>(TOTAL_QUESTIONS);
        List<String> candidateContents = new ArrayList<>(TOTAL_QUESTIONS);

        for (int bankIndex = 0; bankIndex < BANKS.size(); bankIndex++) {
            BankSeed seed = BANKS.get(bankIndex);
            QuestionBank bank = findOrCreateBank(seed);
            bank.getTags().addAll(resolveBankTags(seed));
            bank = banks.save(bank);

            int questionCount = BASE_QUESTIONS_PER_BANK + (bankIndex < BANKS_WITH_EXTRA_QUESTION ? 1 : 0);
            for (int questionIndex = 0; questionIndex < questionCount; questionIndex++) {
                Concept concept = conceptAt(bankIndex, questionIndex);
                String content = questionContent(seed, questionIndex, concept);
                if (!generatedQuestions.add(content)) {
                    throw new IllegalStateException("Duplicate question generated: " + content);
                }
                candidateContents.add(content);
                candidateQuestions.add(createQuestion(bank, questionIndex, concept, content));
            }
            log.info("Prepared question bank {}/{}: {} questions.", bankIndex + 1, BANK_COUNT, questionCount);
        }

        log.info("Checking existing question content in a single batch query.");
        Set<String> existingContents = new HashSet<>(questions.findExistingQuestionContents(candidateContents));
        List<Question> newQuestions = candidateQuestions.stream()
                .filter(question -> !existingContents.contains(question.getRevisions().get(0).getContent()))
                .toList();

        log.info("Saving {} new questions; {} matching questions already exist.",
                newQuestions.size(), candidateQuestions.size() - newQuestions.size());
        questions.saveAll(newQuestions);
        log.info("Programming question seeder completed: created {} question(s) across {} banks.",
                newQuestions.size(), BANK_COUNT);
    }

    private QuestionBank findOrCreateBank(BankSeed seed) {
        String name = seed.name();
        for (int suffix = 0; suffix < 100; suffix++) {
            String candidateName = suffix == 0 ? name : name + " (Seed " + suffix + ")";
            String normalizedName = normalize(candidateName);
            var existing = banks.findFirstByNormalizedName(normalizedName);
            if (existing.isPresent()) {
                QuestionBank bank = existing.get();
                if (bank.getQuestionType() == QuestionType.QUIZ
                        && bank.getStatus() != QuestionBankStatus.ARCHIVED
                        && bank.getStatus() != QuestionBankStatus.DELETED) {
                    return bank;
                }
                continue;
            }

            QuestionBank bank = new QuestionBank();
            bank.setName(candidateName);
            bank.setNormalizedName(normalizedName);
            bank.setDescription(seed.description());
            bank.setQuestionType(QuestionType.QUIZ);
            bank.setStatus(QuestionBankStatus.PUBLISHED);
            bank.setShared(true);
            return banks.save(bank);
        }
        throw new IllegalStateException("Could not find a reusable question bank for " + seed.name());
    }

    private Set<Tag> resolveBankTags(BankSeed seed) {
        Set<Tag> resolved = new HashSet<>();
        for (TagReference reference : seed.tags()) {
            TagGroup group = tagGroups.findByNormalizedName(normalize(reference.groupName()))
                    .filter(candidate -> candidate.getStatus() == CatalogStatus.ACTIVE)
                    .orElseThrow(() -> new IllegalStateException(
                            "Required question tag group is missing or inactive: " + reference.groupName()));
            Tag tag = tags.findFirstByGroupIdAndNameIgnoreCase(group.getId(), reference.name())
                    .filter(candidate -> candidate.getStatus() == CatalogStatus.ACTIVE)
                    .orElseThrow(() -> new IllegalStateException(
                            "Required question tag is missing or inactive: " + reference.groupName() + " / " + reference.name()));
            resolved.add(tag);
        }
        return resolved;
    }

    private Question createQuestion(QuestionBank bank, int index, Concept concept, String content) {
        Question question = new Question();
        question.setBank(bank);
        question.setType(QuestionType.QUIZ);
        question.setDifficulty(index % 10 < 4 ? Difficulty.EASY : index % 10 < 8 ? Difficulty.MEDIUM : Difficulty.HARD);
        question.setStatus(QuestionStatus.ACTIVE);
        question.setCurrentRevisionNumber(1);

        QuestionRevision revision = new QuestionRevision();
        revision.setQuestion(question);
        revision.setRevisionNumber(1);
        revision.setContent(content);
        revision.setSearchText(content.toLowerCase(Locale.ROOT));
        revision.setContentFormat("TEXT");
        revision.setType(QuestionType.QUIZ);
        revision.setDifficulty(question.getDifficulty());
        revision.setQuizType(QuizType.SINGLE_CHOICE);
        revision.setPoints(BigDecimal.ONE);
        revision.setEstimatedDurationSeconds(60);
        revision.setExplanation(concept.definition());

        List<String> choices = new ArrayList<>();
        choices.add(concept.definition());
        for (int offset = 1; choices.size() < 4; offset++) {
            String distractor = CONCEPTS.get((index + offset * 13) % CONCEPTS.size()).definition();
            if (!choices.contains(distractor)) choices.add(distractor);
        }
        int correctIndex = Math.floorMod(index * 7 + concept.term().hashCode(), choices.size());
        String correct = choices.get(0);
        choices.set(0, choices.get(correctIndex));
        choices.set(correctIndex, correct);

        for (int optionIndex = 0; optionIndex < choices.size(); optionIndex++) {
            QuestionOption option = new QuestionOption();
            option.setRevision(revision);
            option.setContent(choices.get(optionIndex));
            option.setCorrect(choices.get(optionIndex).equals(concept.definition()));
            option.setOrderIndex(optionIndex);
            revision.getOptions().add(option);
        }

        question.getRevisions().add(revision);
        return question;
    }

    private String questionContent(BankSeed seed, int index, Concept concept) {
        return "In the " + seed.name() + " question bank, which statement best describes the programming concept '"
                + concept.term() + "' (item " + (index + 1) + ")?";
    }

    private Concept conceptAt(int bankIndex, int questionIndex) {
        int conceptIndex = Math.floorMod(bankIndex * 17 + questionIndex, CONCEPTS.size());
        return CONCEPTS.get(conceptIndex);
    }

    private String normalize(String value) {
        return value.strip().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    private static List<TagReference> refs(TagReference... tags) {
        return List.of(tags);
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

    private record BankSeed(String name, String description, List<TagReference> tags) {}

    private record TagReference(String groupName, String name) {}

    private record Concept(String term, String definition) {}
}
