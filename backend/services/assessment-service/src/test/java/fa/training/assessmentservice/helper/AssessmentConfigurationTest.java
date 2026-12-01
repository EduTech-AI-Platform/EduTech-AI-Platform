package fa.training.assessmentservice.helper;

import fa.training.assessmentservice.base.crud.spec.AutoSpecBuilder;
import fa.training.assessmentservice.domain.Assessment;
import fa.training.assessmentservice.domain.AssessmentBank;
import fa.training.assessmentservice.domain.AssessmentCategory;
import fa.training.assessmentservice.domain.AssessmentQuestion;
import fa.training.assessmentservice.domain.Question;
import fa.training.assessmentservice.domain.QuestionBank;
import fa.training.assessmentservice.domain.QuestionOption;
import fa.training.assessmentservice.domain.QuestionRevision;
import fa.training.assessmentservice.dto.AssessmentBankDTO;
import fa.training.assessmentservice.dto.AssessmentDTO;
import fa.training.assessmentservice.enums.AssessmentStatus;
import fa.training.assessmentservice.enums.AssessmentType;
import fa.training.assessmentservice.enums.QuestionEnums.Difficulty;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.exception.AssessmentConflictException;
import fa.training.assessmentservice.exception.BusinessValidationException;
import fa.training.assessmentservice.exception.GlobalExceptionHandler;
import fa.training.assessmentservice.mapper.AssessmentMapperImpl;
import fa.training.assessmentservice.repository.AssessmentCategoryRepository;
import fa.training.assessmentservice.repository.AssessmentRepository;
import fa.training.assessmentservice.repository.QuestionBankRepository;
import fa.training.assessmentservice.service.impl.AssessmentServiceImpl;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import fa.training.assessmentservice.repository.AssessmentPolicyRepository;

class AssessmentConfigurationTest {
    private final AssessmentRepository assessments = mock(AssessmentRepository.class);
    private final AssessmentCategoryRepository categories = mock(AssessmentCategoryRepository.class);
    private final QuestionBankRepository banks = mock(QuestionBankRepository.class);
    private final AssessmentQuestionAvailability availability = mock(AssessmentQuestionAvailability.class);
    private final AssessmentServiceImpl service = new AssessmentServiceImpl(
            mock(AutoSpecBuilder.class),
            assessments,
            new AssessmentMapperImpl(),
            categories,
            banks,
            availability,
            mock(AssessmentPolicyRepository.class)
    );

    @Test
    void createsAssessmentWithExistingQuestionBankAndReturnsAllocation() {
        UUID categoryId = UUID.randomUUID();
        UUID bankId = UUID.randomUUID();
        AssessmentCategory category = new AssessmentCategory();
        category.setId(categoryId);
        category.setName("Programming");
        QuestionBank bank = new QuestionBank();
        bank.setId(bankId);
        bank.setName("Java questions");
        when(categories.findById(categoryId)).thenReturn(Optional.of(category));
        when(banks.findById(bankId)).thenReturn(Optional.of(bank));
        when(assessments.saveAndFlush(any(Assessment.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        AssessmentDTO request = request(categoryId, bankId);
        AssessmentDTO response = service.create(request);

        assertEquals(AssessmentStatus.DRAFT, response.getStatus());
        assertEquals(request.getTenantId(), response.getTenantId());
        assertEquals(20, response.getQuestionCount());
        assertEquals(1, response.getBanks().size());
        assertEquals(bankId, response.getBanks().getFirst().getBankId());
        assertEquals("Java questions", response.getBanks().getFirst().getBankName());
        assertEquals(20, response.getBanks().getFirst().getQuestionCount());
    }

    @Test
    void rejectsRepeatedBankIds() {
        UUID categoryId = UUID.randomUUID();
        UUID bankId = UUID.randomUUID();
        AssessmentCategory category = new AssessmentCategory();
        category.setId(categoryId);
        when(categories.findById(categoryId)).thenReturn(Optional.of(category));
        QuestionBank bank = new QuestionBank();
        bank.setId(bankId);
        when(banks.findById(bankId)).thenReturn(Optional.of(bank));
        AssessmentDTO request = request(categoryId, bankId);
        AssessmentBankDTO repeated = new AssessmentBankDTO();
        repeated.setBankId(bankId);
        repeated.setQuestionCount(10);
        request.setBanks(List.of(request.getBanks().getFirst(), repeated));

        assertThrows(BusinessValidationException.class, () -> service.create(request));
    }

    @Test
    void createDoesNotRequireTenantId() {
        UUID categoryId = UUID.randomUUID();
        UUID bankId = UUID.randomUUID();
        AssessmentCategory category = new AssessmentCategory();
        category.setId(categoryId);
        QuestionBank bank = new QuestionBank();
        bank.setId(bankId);
        when(categories.findById(categoryId)).thenReturn(Optional.of(category));
        when(banks.findById(bankId)).thenReturn(Optional.of(bank));
        when(assessments.saveAndFlush(any(Assessment.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        AssessmentDTO request = request(categoryId, bankId);

        AssessmentDTO response = service.create(request);

        assertNull(response.getTenantId());
        assertEquals(AssessmentStatus.DRAFT, response.getStatus());
    }

    @Test
    void draftCannotMoveToAnotherTenant() {
        UUID id = UUID.randomUUID();
        Assessment draft = new Assessment();
        draft.setId(id);
        draft.setStatus(AssessmentStatus.DRAFT);
        draft.setType(AssessmentType.CODING);
        draft.setTenantId(1L);
        when(assessments.findByIdForVersioning(id)).thenReturn(Optional.of(draft));
        when(assessments.findById(id)).thenReturn(Optional.of(draft));
        AssessmentDTO request = new AssessmentDTO();
        request.setTenantId(2L);

        BusinessValidationException error = assertThrows(
                BusinessValidationException.class, () -> service.update(id, request));

        assertTrue(error.getErrors().containsKey("tenantId"));
    }

    @Test
    void legacyDraftCanReceiveTenantIdOnce() {
        UUID id = UUID.randomUUID();
        Long tenantId = 1L;
        Assessment draft = new Assessment();
        draft.setId(id);
        draft.setStatus(AssessmentStatus.DRAFT);
        draft.setType(AssessmentType.FILE_UPLOAD);
        when(assessments.findByIdForVersioning(id)).thenReturn(Optional.of(draft));
        when(assessments.findById(id)).thenReturn(Optional.of(draft));
        when(assessments.saveAndFlush(any(Assessment.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        AssessmentDTO request = new AssessmentDTO();
        request.setTenantId(tenantId);

        AssessmentDTO updated = service.update(id, request);

        assertEquals(tenantId, updated.getTenantId());
    }

    @Test
    void publishStoresTheChosenQuestionSnapshot() {
        UUID id = UUID.randomUUID();
        Assessment draft = new Assessment();
        draft.setId(id);
        draft.setStatus(AssessmentStatus.DRAFT);
        draft.setType(AssessmentType.QUIZ);
        draft.setContentTypes(List.of(AssessmentType.QUIZ));
        draft.setQuestionCount(1);
        draft.setEasyCount(1);
        draft.setMediumCount(0);
        draft.setHardCount(0);
        QuestionBank bank = new QuestionBank();
        bank.setId(UUID.randomUUID());
        bank.setName("Java bank");
        AssessmentBank source = new AssessmentBank();
        source.setAssessment(draft);
        source.setBank(bank);
        source.setQuestionCount(1);
        draft.getBanks().add(source);
        Question question = new Question();
        question.setId(UUID.randomUUID());
        question.setBank(bank);
        QuestionRevision revision = new QuestionRevision();
        revision.setId(UUID.randomUUID());
        revision.setQuestion(question);
        AssessmentQuestion snapshot = new AssessmentQuestion();
        snapshot.setAssessment(draft);
        snapshot.setBank(bank);
        snapshot.setQuestion(question);
        snapshot.setRevision(revision);
        snapshot.setDifficulty(Difficulty.EASY);
        snapshot.setOrderIndex(1);
        when(assessments.findById(id)).thenReturn(Optional.of(draft));
        when(banks.findById(bank.getId())).thenReturn(Optional.of(bank));
        when(availability.select(eq(draft), any())).thenReturn(List.of(snapshot));
        when(assessments.saveAndFlush(any(Assessment.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        service.publish(id);

        assertEquals(AssessmentStatus.PUBLISHED, draft.getStatus());
        assertEquals(List.of(snapshot), draft.getSelectedQuestions());
    }

    @Test
    void detailGroupsSnapshotQuestionsUnderTheirBank() {
        UUID id = UUID.randomUUID();
        Assessment published = new Assessment();
        published.setId(id);
        published.setStatus(AssessmentStatus.PUBLISHED);
        QuestionBank bank = new QuestionBank();
        bank.setId(UUID.randomUUID());
        bank.setName("Java bank");
        AssessmentBank source = new AssessmentBank();
        source.setAssessment(published);
        source.setBank(bank);
        source.setQuestionCount(1);
        published.getBanks().add(source);
        Question question = new Question();
        question.setId(UUID.randomUUID());
        question.setBank(bank);
        question.setType(QuestionType.QUIZ);
        QuestionRevision revision = new QuestionRevision();
        revision.setId(UUID.randomUUID());
        revision.setQuestion(question);
        revision.setRevisionNumber(3);
        revision.setContent("What is Java?");
        revision.setExplanation("Hidden explanation");
        revision.setPoints(BigDecimal.ONE);
        QuestionOption option = new QuestionOption();
        option.setId(UUID.randomUUID());
        option.setRevision(revision);
        option.setContent("A language");
        option.setCorrect(true);
        option.setOrderIndex(1);
        revision.getOptions().add(option);
        AssessmentQuestion snapshot = new AssessmentQuestion();
        snapshot.setAssessment(published);
        snapshot.setBank(bank);
        snapshot.setQuestion(question);
        snapshot.setRevision(revision);
        snapshot.setDifficulty(Difficulty.MEDIUM);
        published.getSelectedQuestions().add(snapshot);
        when(assessments.findById(id)).thenReturn(Optional.of(published));

        AssessmentDTO response = service.getById(id);

        assertEquals(1, response.getBanks().getFirst().getQuestions().size());
        AssessmentBankDTO.SelectedQuestion view = response.getBanks().getFirst().getQuestions().getFirst();
        assertEquals(question.getId(), view.id());
        assertEquals(Difficulty.MEDIUM, view.difficulty());
        assertEquals(3, view.revisionNumber());
        assertEquals("What is Java?", view.content());
        assertEquals("A language", view.options().getFirst().content());
    }

    @Test
    void rejectsDifficultyCountsThatExceedQuestionCountAndReturnsValidationError() {
        UUID categoryId = UUID.randomUUID();
        UUID bankId = UUID.randomUUID();
        AssessmentCategory category = new AssessmentCategory();
        category.setId(categoryId);
        when(categories.findById(categoryId)).thenReturn(Optional.of(category));
        QuestionBank bank = new QuestionBank();
        bank.setId(bankId);
        when(banks.findById(bankId)).thenReturn(Optional.of(bank));
        AssessmentDTO request = request(categoryId, bankId);
        request.setEasyCount(100);
        request.setMediumCount(100);
        request.setHardCount(100);

        BusinessValidationException error = assertThrows(
                BusinessValidationException.class, () -> service.create(request));
        var response = new GlobalExceptionHandler().handleBusiness(error);

        assertEquals(422, response.getStatusCode().value());

        var body = response.getBody();
        assertNotNull(body);

        assertTrue(body.getErrors().containsKey("difficultyCount"));
    }

    @Test
    void rejectsInvalidDifficultyTotalEvenForNonQuestionAssessment() {
        UUID categoryId = UUID.randomUUID();
        AssessmentCategory category = new AssessmentCategory();
        category.setId(categoryId);
        when(categories.findById(categoryId)).thenReturn(Optional.of(category));
        AssessmentDTO request = request(categoryId, UUID.randomUUID());
        request.setType(AssessmentType.CODING);
        request.setBanks(null);
        request.setEasyCount(100);
        request.setMediumCount(100);
        request.setHardCount(100);

        BusinessValidationException error = assertThrows(
                BusinessValidationException.class, () -> service.create(request));

        assertTrue(error.getErrors().containsKey("difficultyCount"));
    }

    @Test
    void editingPublishedAssessmentCreatesNewDraftWithItsOwnId() {
        UUID oldId = UUID.randomUUID();
        UUID seriesId = UUID.randomUUID();
        UUID bankId = UUID.randomUUID();
        Assessment published = new Assessment();
        published.setId(oldId);
        published.setSeriesId(seriesId);
        published.setVersionNumber(1);
        published.setStatus(AssessmentStatus.PUBLISHED);
        Long tenantId = 1L;
        published.setTenantId(tenantId);
        published.setTitle("Original quiz");
        published.setType(AssessmentType.QUIZ);
        published.setQuestionCount(20);
        published.setEasyCount(6);
        published.setMediumCount(10);
        published.setHardCount(4);
        QuestionBank bank = new QuestionBank();
        bank.setId(bankId);
        bank.setName("Java questions");
        AssessmentBank allocation = new AssessmentBank();
        allocation.setAssessment(published);
        allocation.setBank(bank);
        allocation.setQuestionCount(20);
        published.getBanks().add(allocation);
        when(assessments.findByIdForVersioning(oldId)).thenReturn(Optional.of(published));
        when(assessments.findFirstBySeriesIdOrderByVersionNumberDesc(seriesId))
                .thenReturn(Optional.of(published));
        when(assessments.saveAndFlush(any(Assessment.class))).thenAnswer(invocation -> {
            Assessment saved = invocation.getArgument(0);
            if (saved.getId() == null) saved.setId(UUID.randomUUID());
            return saved;
        });

        AssessmentDTO change = new AssessmentDTO();
        change.setTitle("Revised quiz");
        AssessmentDTO next = service.update(oldId, change);

        assertNotEquals(oldId, next.getId());
        assertEquals(seriesId, next.getSeriesId());
        assertEquals(tenantId, next.getTenantId());
        assertEquals(2, next.getVersionNumber());
        assertEquals(AssessmentStatus.DRAFT, next.getStatus());
        assertEquals("Revised quiz", next.getTitle());
        assertEquals(bankId, next.getBanks().getFirst().getBankId());
        assertEquals(AssessmentStatus.PUBLISHED, published.getStatus());
        assertEquals("Original quiz", published.getTitle());
    }

    @Test
    void refusesToDeletePublishedClosedAndArchivedVersions() {
        for (AssessmentStatus status : List.of(
                AssessmentStatus.PUBLISHED, AssessmentStatus.CLOSED, AssessmentStatus.ARCHIVED)) {
            UUID id = UUID.randomUUID();
            Assessment version = new Assessment();
            version.setId(id);
            version.setStatus(status);
            when(assessments.findById(id)).thenReturn(Optional.of(version));

            assertThrows(AssessmentConflictException.class, () -> service.delete(id));
        }
        verify(assessments, never()).delete(any(Assessment.class));
    }

    @Test
    void stillDeletesDraftVersions() {
        UUID id = UUID.randomUUID();
        Assessment draft = new Assessment();
        draft.setId(id);
        draft.setStatus(AssessmentStatus.DRAFT);
        when(assessments.findById(id)).thenReturn(Optional.of(draft));

        service.delete(id);

        verify(assessments).delete(draft);
    }

    private AssessmentDTO request(UUID categoryId, UUID bankId) {
        AssessmentBankDTO allocation = new AssessmentBankDTO();
        allocation.setBankId(bankId);
        allocation.setQuestionCount(20);
        AssessmentDTO request = new AssessmentDTO();
        request.setTitle("Java quiz");
        request.setCategoryId(categoryId);
        request.setType(AssessmentType.QUIZ);
        request.setDurationMinutes(30);
        request.setMaxAttempts(1);
        request.setQuestionCount(20);
        request.setEasyCount(6);
        request.setMediumCount(10);
        request.setHardCount(4);
        request.setBanks(List.of(allocation));
        return request;
    }
}
