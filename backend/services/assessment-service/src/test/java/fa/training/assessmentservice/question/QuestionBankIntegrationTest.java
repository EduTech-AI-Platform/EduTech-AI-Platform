package fa.training.assessmentservice.question;

import static fa.training.assessmentservice.question.QuestionFixtures.*;

import fa.training.assessmentservice.domain.*;
import fa.training.assessmentservice.dto.*;
import fa.training.assessmentservice.dto.QuestionDtos.*;
import fa.training.assessmentservice.dto.QuestionFilter;
import fa.training.assessmentservice.enums.QuestionEnums.*;
import fa.training.assessmentservice.exception.*;
import fa.training.assessmentservice.repository.*;
import fa.training.assessmentservice.service.*;
import fa.training.assessmentservice.mapper.QuestionFileCodec;
import fa.training.assessmentservice.security.CurrentActor;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.data.domain.PageRequest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.*;
import java.util.concurrent.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "spring.config.additional-location=optional:file:src/main/resources/application-example.properties",
        "spring.jpa.hibernate.ddl-auto=create-drop", "eureka.client.enabled=false",
        "spring.datasource.username=postgres", "spring.datasource.password=",
        "spring.jpa.open-in-view=false", "spring.profiles.active=test"
})
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named = "EXM003_TEST_DB_URL", matches = "jdbc:postgresql://127\\.0\\.0\\.1:.*")
class QuestionBankIntegrationTest {
    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> System.getenv("EXM003_TEST_DB_URL"));
    }

    @Autowired
    QuestionBankService banks;
    @Autowired
    TagGroupService groups;
    @Autowired
    TagService tags;
    @Autowired
    AssessmentService assessments;
    @Autowired
    AssessmentCategoryService assessmentCategories;
    @Autowired
    BankQuestionService questions;
    @Autowired
    QuestionImportService imports;
    @Autowired
    QuestionRepository questionRepository;
    @Autowired
    QuestionRevisionRepository revisions;
    @Autowired
    QuestionFileCodec codec;
    @Autowired
    MockMvc mvc;

    @BeforeEach
    void signIn() {
        authenticate();
    }

    @AfterEach
    void signOut() {
        SecurityContextHolder.clearContext();
    }

    private static UsernamePasswordAuthenticationToken authenticatedActor() {
        return new UsernamePasswordAuthenticationToken(new CurrentActor(1L, 1L, Set.of("ADMIN")), null, List.of());
    }

    private static void authenticate() {
        SecurityContextHolder.getContext().setAuthentication(authenticatedActor());
    }
    private QuestionBankDTO bank() {
        return banks.create(bankRequest("bank-" + UUID.randomUUID(), "Java Bank " + UUID.randomUUID(), null, null));
    }
    private QuestionDTO quiz(UUID bankId, String code, Long expected) {
        return question(bankId, code, QuestionType.QUIZ, QuizType.MULTIPLE_CHOICE, Difficulty.EASY,
            "How do you sort data in Java?", null, BigDecimal.ONE, 90, null, null, null,
            List.of(option("int", true), option("boolean", true), option("String", false)), expected);
    }

    @Test
    void createsWholeAggregateAndPreservesOldOptionsAcrossAnswerChanges() {
        var b = bank();
        var created = questions.create(quiz(b.getId(), "java-001", null));
        assertEquals(3, created.getOptions().size());
        var updated = questions.setAnswers(created.getId(), new AnswersCommand(Set.of(created.getOptions().getFirst().getId()), created.getLockVersion()));
        assertEquals(2, updated.getRevisionNumber());
        assertEquals(1, updated.getOptions().stream().filter(QuestionOptionDTO::getIsCorrect).count());
        var history = questions.history(created.getId());
        assertEquals(2, history.size());
        assertEquals(2, history.get(1).getOptions().stream().filter(QuestionOptionDTO::getIsCorrect).count());
        assertNotEquals(created.getOptions().getFirst().getId(), updated.getOptions().getFirst().getId());
        assertThrows(BusinessValidationException.class, () -> questions.setAnswers(created.getId(),
            new AnswersCommand(Set.of(created.getOptions().getFirst().getId()), updated.getLockVersion())));
    }

    @Test
    void historyPreservesQuestionTypeAndDifficultyForEachRevision() {
        var b = bank();
        var created = questions.create(quiz(b.getId(), "difficulty-history", null));
        var update = quiz(b.getId(), "", created.getLockVersion());
        update.setDifficulty(Difficulty.HARD);

        var updated = questions.update(created.getId(), update);
        var history = questions.history(created.getId());

        assertEquals(2, history.size());
        assertEquals(QuestionType.QUIZ, history.get(0).getType());
        assertEquals(Difficulty.HARD, history.get(0).getDifficulty());
        assertEquals(QuestionType.QUIZ, history.get(1).getType());
        assertEquals(Difficulty.EASY, history.get(1).getDifficulty());

        var restored = questions.restoreRevision(created.getId(), 1, new VersionCommand(updated.getLockVersion()));
        assertEquals(QuestionType.QUIZ, restored.getType());
        assertEquals(Difficulty.EASY, restored.getDifficulty());
    }

    @Test void activatesArchivesRestoresAndPreventsHardDeletionOfActivatedQuestions() {
        var bankId = bank().getId();
        var created = questions.create(quiz(bankId, "java-002", null));
        var active = questions.status(created.getId(), QuestionStatus.ACTIVE, new VersionCommand(created.getLockVersion()));
        assertEquals(QuestionStatus.ACTIVE, active.getStatus());
        assertThrows(BadRequestException.class, () -> questions.delete(active.getId(), active.getLockVersion()));
        var archived = questions.status(active.getId(), QuestionStatus.ARCHIVED, new VersionCommand(active.getLockVersion()));
        var filter = new QuestionFilter();
        filter.setBankId(bankId);
        assertEquals(0, list(questions, filter, PageRequest.of(0, 10)).getTotalElements());
        filter.setStatus(QuestionStatus.ARCHIVED);
        assertEquals(1, list(questions, filter, PageRequest.of(0, 10)).getTotalElements());
        assertEquals(QuestionStatus.ACTIVE, questions.status(archived.getId(), QuestionStatus.ACTIVE, new VersionCommand(archived.getLockVersion())).getStatus());
    }
    @Test void deletesOnlyUnusedDraftAndRollsBackDuplicateAggregate() {
        var b = bank();
        var valid = quiz(b.getId(), "java-003", null);
        var invalid = quiz(b.getId(), "java-004", null);
        invalid.setContent("");
        assertThrows(BusinessValidationException.class, () -> questions.createBatch(List.of(valid, invalid)));
        var filter = new QuestionFilter();
        filter.setBankId(b.getId());
        assertEquals(0, list(questions, filter, PageRequest.of(0, 10)).getTotalElements());
        var created = questions.create(quiz(b.getId(), "java-003", null));
        questions.delete(created.getId(), created.getLockVersion());
        assertThrows(ResourceNotFoundException.class, () -> questions.getById(created.getId()));
        assertTrue(revisions.findByQuestionIdOrderByRevisionNumberDesc(created.getId()).isEmpty());
    }
    @Test void sharesTagsAcrossBanksAndAllowsBanksWithoutTags() {
        var suffix = UUID.randomUUID();
        var language = groups.create(groupRequest("language-" + suffix, "Language " + suffix, TagCategory.TECHNOLOGY, null));
        var framework = groups.create(groupRequest("framework-" + suffix, "Framework " + suffix, TagCategory.TECHNOLOGY, null));
        var java = tags.create(tagRequest(language.getId(), "Java", null));
        var spring = tags.create(tagRequest(framework.getId(), "Spring Boot", null));
        var firstRequest = bankRequest("bank-with-shared-tags", "Java Bank", null, null);
        firstRequest.setTagIds(Set.of(java.getId(), spring.getId()));
        var firstBank = banks.create(firstRequest);
        var secondRequest = bankRequest("second-bank-with-shared-tag", "Second Bank", null, null);
        secondRequest.setTagIds(Set.of(java.getId()));
        var secondBank = banks.create(secondRequest);
        var emptyBank = bank();
        assertEquals(Set.of(java.getId(), spring.getId()), banks.getById(firstBank.getId()).getTagIds());
        assertEquals(Set.of(java.getId()), banks.getById(secondBank.getId()).getTagIds());
        assertEquals(language.getId(), tags.getById(java.getId()).getGroupId());
        var groupFilter = new TagGroupFilter();
        var groupPage = groups.getAll(PageRequest.of(0, 10), null, groupFilter);
        assertTrue(groupPage.getContent().stream().anyMatch(group -> group.getId().equals(language.getId())));
        assertTrue(groupPage.getContent().stream().anyMatch(group -> group.getId().equals(framework.getId())));
        assertDoesNotThrow(() -> questions.create(quiz(emptyBank.getId(), "untagged-001", null)));
        groups.archive(framework.getId(), new VersionCommand(framework.getLockVersion()));
        var tagFilter = new TagFilter();
        tagFilter.setStatus(CatalogStatus.ACTIVE);
        tagFilter.setGroupId(language.getId());
        assertEquals(1, tags.getAll(PageRequest.of(0, 10), null, tagFilter).getTotalElements());
    }
    @Test void questionCrudUsesTheSameUnscopedAccessModelAsAssessment() {
        var b = bank();
        var q = questions.create(quiz(b.getId(), "java-007", null));
        assertEquals(q.getId(), questions.getById(q.getId()).getId());
        var filter = new QuestionFilter();
        filter.setBankId(b.getId());
        assertEquals(1, questions.export(filter).size());
    }
    @Test void staleAggregateAndTwoConcurrentEditsCannotOverwriteEachOther() throws Exception {
        var b = bank();
        var q = questions.create(quiz(b.getId(), "java-008", null));
        var gate = new CyclicBarrier(2);
        try (var pool = Executors.newFixedThreadPool(2)) {
            Callable<Boolean> edit = () -> {
                authenticate();
                try {
                    gate.await(10, TimeUnit.SECONDS);
                    questions.update(q.getId(), quiz(b.getId(), "", q.getLockVersion()));
                    return true;
                } catch (BadRequestException | OptimisticLockingFailureException |
                         org.springframework.dao.DataIntegrityViolationException ex) {
                    return false;
                } finally {
                    SecurityContextHolder.clearContext();
                }
            };
            var results = pool.invokeAll(List.of(edit, edit));
            int successes = 0;
            for (var result : results) if (result.get(20, TimeUnit.SECONDS)) successes++;
            assertEquals(1, successes);
        }
        assertEquals(2, questions.history(q.getId()).size());
    }
    @Test void importsFileSynchronouslyAndReturnsCreatedQuestionIds() {
        var b = bank();
        var first = new LinkedHashMap<>(codec.read("template.xlsx", codec.template()).getFirst());
        var second = new LinkedHashMap<>(first);
        second.put("content", "A second valid question about Java types?");
        var upload = new MockMultipartFile("file", "questions.xlsx", "application/octet-stream",
                codec.write(List.of(first, second), false, false));

        var result = imports.importFile(b.getId(), upload);

        assertEquals(2, result.importedCount());
        assertEquals(2, result.questionIds().size());
        var filter = new QuestionFilter();
        filter.setBankId(b.getId());
        assertEquals(2, list(questions, filter, PageRequest.of(0, 10)).getTotalElements());
    }

    @Test void invalidImportDoesNotCreateAnyQuestion() {
        var b = bank();
        var valid = new LinkedHashMap<>(codec.read("template.xlsx", codec.template()).getFirst());
        var invalid = new LinkedHashMap<>(valid);
        invalid.put("content", "");
        var upload = new MockMultipartFile("file", "questions.xlsx", "application/octet-stream",
                codec.write(List.of(valid, invalid), false, false));

        assertThrows(BusinessValidationException.class, () -> imports.importFile(b.getId(), upload));
        var filter = new QuestionFilter();
        filter.setBankId(b.getId());
        assertEquals(0, list(questions, filter, PageRequest.of(0, 10)).getTotalElements());
    }
    @Test void httpCreatesAggregateAndReturnsValidationAndConflictContracts() throws Exception {
        var b = bank();
        var request = quiz(b.getId(), "java-http", null);
        var auth = new UsernamePasswordAuthenticationToken("test-user", null, crudAuthorities());
        mvc.perform(post("/api/v1/questions").with(authentication(auth)).with(csrf())
                        .contentType("application/json").content(codec.json(request)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.options.length()").value(3))
                .andExpect(jsonPath("$.options[0].isCorrect").value(true));
        mvc.perform(post("/api/v1/questions").with(authentication(auth)).with(csrf())
                        .contentType("application/json").content("{}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors").isMap());
        authenticate();
        var filter = new QuestionFilter();
        filter.setBankId(b.getId());
        var q = list(questions, filter, PageRequest.of(0, 10)).getContent().getFirst();
        mvc.perform(put("/api/v1/questions/" + q.getId()).with(authentication(auth)).with(csrf())
                        .contentType("application/json").content(codec.json(quiz(b.getId(), "", -1L))))
                .andExpect(status().isBadRequest());
    }
    @Test void httpPatchUpdatesOnlyProvidedQuestionField() throws Exception {
        var b = bank();
        var created = questions.create(quiz(b.getId(), "java-patch", null));
        var request = new QuestionDTO();
        request.setContent("Updated Java question content?");
        request.setExpectedLockVersion(created.getLockVersion());
        var auth = new UsernamePasswordAuthenticationToken("test-user", null, crudAuthorities());

        mvc.perform(patch("/api/v1/questions/{id}", created.getId()).with(authentication(auth)).with(csrf())
                        .contentType("application/json").content(codec.json(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").value("Updated Java question content?"))
                .andExpect(jsonPath("$.bankId").value(b.getId().toString()))
                .andExpect(jsonPath("$.options.length()").value(3));

        assertEquals(2, questions.history(created.getId()).size());
    }

    @Test void essayHasNoQuizOptionsAndUsesWordLimits() {
        var essayBank = bankRequest("essay-bank-" + UUID.randomUUID(), "Essay Bank " + UUID.randomUUID(), null, null);
        essayBank.setQuestionType(QuestionType.ESSAY);
        var b = banks.create(essayBank);
        var request = question(b.getId(), "essay-001", QuestionType.ESSAY, null, Difficulty.MEDIUM,
            "Explain encapsulation with a Java example.", null, new BigDecimal("5.00"), 600, 50, 500,
            null, List.of(), null);
        var created = questions.create(request);
        assertTrue(created.getOptions().isEmpty());
        assertEquals(50, created.getMinWords());
        assertEquals(QuestionStatus.ACTIVE, questions.status(created.getId(), QuestionStatus.ACTIVE,
            new VersionCommand(created.getLockVersion())).getStatus());
        assertThrows(BusinessValidationException.class, () -> questions.setOptions(created.getId(),
            new OptionsCommand(List.of(option("wrong", true)), created.getLockVersion())));
    }
    @Test void groupNamesAreUnique() {
        var name = "language-" + UUID.randomUUID();
        groups.create(groupRequest("language", name, TagCategory.TECHNOLOGY, null));
        assertThrows(org.springframework.dao.DataIntegrityViolationException.class, () ->
            groups.create(groupRequest("other", " " + name.toUpperCase(Locale.ROOT) + " ", TagCategory.TECHNOLOGY, null)));
    }
    @Test void questionDeleteEndpointRequiresExpectedVersion() throws Exception {
        var created = questions.create(quiz(bank().getId(), "delete-http", null));
        var auth = new UsernamePasswordAuthenticationToken("test-user", null, List.of());
        mvc.perform(delete("/api/v1/questions/{id}", created.getId()).with(authentication(auth)).with(csrf()))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors.expectedLockVersion").isArray());
        mvc.perform(delete("/api/v1/questions/{id}", created.getId()).param("expectedLockVersion", "99")
            .with(authentication(auth)).with(csrf())).andExpect(status().isBadRequest());
        mvc.perform(delete("/api/v1/questions/{id}", created.getId()).param("expectedLockVersion", "0")
            .with(authentication(auth)).with(csrf())).andExpect(status().isNoContent());
    }

    @Test void inheritedCatalogCrudUsesBaseCrudAndPartialUpdates() {
        var bank = bank();
        var suffix = UUID.randomUUID();
        var group = groups.create(groupRequest("language-" + suffix, "Language " + suffix, TagCategory.TECHNOLOGY, null));
        var patch = new QuestionBankDTO();
        patch.setName("Updated bank");
        patch.setExpectedLockVersion(bank.getLockVersion());
        var updated = banks.update(bank.getId(), patch);
        assertEquals("Updated bank", updated.getName());
        assertEquals(bank.getId(), banks.getById(bank.getId()).getId());
        assertEquals(group.getId(), groups.getById(group.getId()).getId());
        assertThrows(BadRequestException.class, () -> banks.update(bank.getId(), patch));
    }

    @Test void inheritedQuestionCreateIgnoresServerFieldsAndDeleteRequiresVersion() {
        var request = quiz(bank().getId(), "protected-fields", null);
        request.setStatus(QuestionStatus.ACTIVE);
        request.setRevisionNumber(99);
        request.setLockVersion(99L);
        request.setIsActive(false);
        var created = questions.create(request);
        assertEquals(QuestionStatus.ACTIVE, created.getStatus());
        assertEquals(1, created.getRevisionNumber());
        assertTrue(created.getIsActive());
        assertThrows(BusinessValidationException.class, () -> questions.delete(created.getId()));
    }

    @Test void baseExtensionKeepsExistingAssessmentCrudBehavior() {
        var category = new AssessmentCategoryDTO();
        category.setCode("legacy-" + UUID.randomUUID());
        category.setName("Legacy category");
        var savedCategory = assessmentCategories.create(category);
        var request = new AssessmentDTO();
        request.setTitle("Legacy assessment");
        request.setCategoryId(savedCategory.getId());
        request.setType(fa.training.assessmentservice.enums.AssessmentType.QUIZ);
        request.setDurationMinutes(60);
        request.setMaxAttempts(1);
        var created = assessments.create(request);
        assertEquals(created.getId(), assessments.getById(created.getId()).getId());
        var patch = new AssessmentDTO();
        patch.setTitle("Updated assessment");
        assertEquals("Updated assessment", assessments.update(created.getId(), patch).getTitle());
        assessments.delete(created.getId());
        assertThrows(ResourceNotFoundException.class, () -> assessments.getById(created.getId()));
        assessmentCategories.delete(savedCategory.getId());
    }

    private static List<SimpleGrantedAuthority> crudAuthorities() {
        return List.of("ASSESSMENT_READ", "ASSESSMENT_CREATE", "ASSESSMENT_UPDATE", "ASSESSMENT_DELETE").stream()
                .map(SimpleGrantedAuthority::new).toList();
    }
}
