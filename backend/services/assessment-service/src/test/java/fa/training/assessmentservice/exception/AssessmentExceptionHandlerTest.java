package fa.training.assessmentservice.exception;

import fa.training.assessmentservice.controller.AssessmentController;
import fa.training.assessmentservice.controller.AssessmentCategoryController;
import fa.training.assessmentservice.dto.AssessmentDTO;
import fa.training.assessmentservice.dto.AssessmentBankDTO;
import fa.training.assessmentservice.dto.AssessmentCategoryDTO;
import fa.training.assessmentservice.dto.AssessmentFilter;
import fa.training.assessmentservice.enums.QuestionEnums.Difficulty;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.enums.QuestionEnums.QuizType;
import fa.training.assessmentservice.service.AssessmentService;
import fa.training.assessmentservice.service.AssessmentCategoryService;
import org.springframework.dao.CannotAcquireLockException;
import org.springframework.dao.DataIntegrityViolationException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableHandlerMethodArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.UUID;
import java.util.List;
import java.util.Map;
import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import org.mockito.ArgumentCaptor;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.ArgumentMatchers.any;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AssessmentExceptionHandlerTest {
    private final AssessmentService service = mock(AssessmentService.class);
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.standaloneSetup(new AssessmentController(service))
                .setControllerAdvice(new GlobalExceptionHandler())
                .setCustomArgumentResolvers(new PageableHandlerMethodArgumentResolver())
                .build();
    }

    @Test
    void publishingNonDraftAssessmentReturnsConflict() throws Exception {
        UUID id = UUID.randomUUID();
        when(service.publish(id)).thenThrow(
                new AssessmentConflictException("Only draft assessments can be published"));

        mvc.perform(post("/api/v1/assessment/{id}/publish", id))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));
    }

    @Test
    void invalidAssessmentIdReturnsBadRequest() throws Exception {
        mvc.perform(get("/api/v1/assessment/not-a-uuid/versions"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void malformedAssessmentBodyReturnsBadRequest() throws Exception {
        mvc.perform(post("/api/v1/assessment")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void negativeDifficultyCountReturnsFieldValidationError() throws Exception {
        String body = """
                {
                  "title": "Java quiz",
                  "categoryId": "%s",
                  "type": "QUIZ",
                  "durationMinutes": 30,
                  "maxAttempts": 1,
                  "easyCount": -1
                }
                """.formatted(UUID.randomUUID());

        mvc.perform(post("/api/v1/assessment")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.easyCount[0]").exists());
    }

    @Test
    void createWithoutTenantIdIsAccepted() throws Exception {
        String body = """
                {
                  "title": "Java quiz",
                  "categoryId": "%s",
                  "type": "QUIZ",
                  "durationMinutes": 30,
                  "maxAttempts": 1
                }
                """.formatted(UUID.randomUUID());

        when(service.create(any(AssessmentDTO.class))).thenReturn(new AssessmentDTO());

        mvc.perform(post("/api/v1/assessment")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk());
    }

    @Test
    void listBindsTenantIdFilter() throws Exception {
        Long tenantId = 1L;
        ArgumentCaptor<AssessmentFilter> filter = ArgumentCaptor.forClass(AssessmentFilter.class);

        mvc.perform(get("/api/v1/assessment").param("tenantId", tenantId.toString()))
                .andExpect(status().isOk());

        verify(service).getAll(any(Pageable.class), isNull(), filter.capture());
        assertEquals(tenantId, filter.getValue().getTenantId());
    }

    @Test
    void unsupportedContentTypeReturnsUnsupportedMediaType() throws Exception {
        mvc.perform(post("/api/v1/assessment")
                        .contentType(MediaType.TEXT_PLAIN)
                        .content("assessment"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.status").value(415));
    }

    @Test
    void unsupportedMethodReturnsMethodNotAllowed() throws Exception {
        mvc.perform(put("/api/v1/assessment/{id}/publish", UUID.randomUUID()))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.status").value(405));
    }

    @Test
    void patchAssessmentUsesBaseCrudRoute() throws Exception {
        UUID id = UUID.randomUUID();
        AssessmentDTO updated = new AssessmentDTO();
        updated.setId(id);
        when(service.patch(eq(id), any(AssessmentDTO.class))).thenReturn(updated);

        mvc.perform(patch("/api/v1/assessment/{id}", id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id.toString()));
    }

    @Test
    void assessmentStillUsesBasePutAndDeleteRoutes() throws Exception {
        UUID id = UUID.randomUUID();
        AssessmentDTO updated = new AssessmentDTO();
        updated.setId(id);
        when(service.update(eq(id), any(AssessmentDTO.class))).thenReturn(updated);

        mvc.perform(put("/api/v1/assessment/{id}", id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id.toString()));
        mvc.perform(delete("/api/v1/assessment/{id}", id))
                .andExpect(status().isNoContent());

        verify(service).delete(id);
    }

    @Test
    void otherCrudControllersStillExposePatch() throws Exception {
        AssessmentCategoryService categories = mock(AssessmentCategoryService.class);
        MockMvc categoryMvc = MockMvcBuilders.standaloneSetup(new AssessmentCategoryController(categories))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
        UUID id = UUID.randomUUID();
        AssessmentCategoryDTO updated = new AssessmentCategoryDTO();
        updated.setId(id);
        when(categories.patch(eq(id), any(AssessmentCategoryDTO.class))).thenReturn(updated);

        categoryMvc.perform(patch("/api/v1/assessment-categories/{id}", id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id.toString()));
    }

    @Test
    void getByIdReturnsOneVersionWhileVersionsReturnsTheSeries() throws Exception {
        UUID seriesId = UUID.randomUUID();
        AssessmentDTO first = new AssessmentDTO();
        first.setId(UUID.randomUUID());
        first.setSeriesId(seriesId);
        first.setVersionNumber(1);
        AssessmentDTO second = new AssessmentDTO();
        second.setId(UUID.randomUUID());
        second.setSeriesId(seriesId);
        second.setVersionNumber(2);
        when(service.getById(first.getId())).thenReturn(first);
        when(service.getVersions(first.getId())).thenReturn(List.of(first, second));

        mvc.perform(get("/api/v1/assessment/{id}", first.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(first.getId().toString()))
                .andExpect(jsonPath("$.versionNumber").value(1));
        mvc.perform(get("/api/v1/assessment/{id}/versions", first.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(first.getId().toString()))
                .andExpect(jsonPath("$[1].id").value(second.getId().toString()));
    }

    @Test
    void assessmentDetailDoesNotExposeAnswersOrExplanations() throws Exception {
        UUID id = UUID.randomUUID();
        AssessmentDTO assessment = new AssessmentDTO();
        assessment.setId(id);
        AssessmentBankDTO bank = new AssessmentBankDTO();
        bank.setBankId(UUID.randomUUID());
        bank.setQuestionCount(20);
        bank.setQuestions(List.of(new AssessmentBankDTO.SelectedQuestion(
                UUID.randomUUID(), 2, QuestionType.QUIZ, Difficulty.MEDIUM,
                "What is Java?", QuizType.SINGLE_CHOICE, BigDecimal.ONE,
                60, null, null, null,
                List.of(new AssessmentBankDTO.SelectedOption(
                        UUID.randomUUID(), "A language", 1)))));
        assessment.setBanks(List.of(bank));
        when(service.getById(id)).thenReturn(assessment);

        mvc.perform(get("/api/v1/assessment/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.banks[0].questions[0].difficulty").value("MEDIUM"))
                .andExpect(jsonPath("$.banks[0].questions[0].explanation").doesNotExist())
                .andExpect(jsonPath("$.banks[0].questions[0].options[0].isCorrect").doesNotExist());
    }

    @Test
    void businessValidationReturnsFieldErrors() throws Exception {
        UUID id = UUID.randomUUID();
        when(service.publish(id)).thenThrow(new BusinessValidationException(
                Map.of("difficultyCount", List.of("Counts must total questionCount"))));

        mvc.perform(post("/api/v1/assessment/{id}/publish", id))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors.difficultyCount[0]")
                        .value("Counts must total questionCount"));
    }

    @Test
    void missingAssessmentReturnsNotFound() throws Exception {
        UUID id = UUID.randomUUID();
        when(service.publish(id)).thenThrow(new ResourceNotFoundException("Assessment not found"));

        mvc.perform(post("/api/v1/assessment/{id}/publish", id))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    void databaseConflictsReturnSanitizedConflict() throws Exception {
        UUID id = UUID.randomUUID();
        when(service.publish(id)).thenThrow(new DataIntegrityViolationException("private SQL detail"));

        mvc.perform(post("/api/v1/assessment/{id}/publish", id))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message")
                        .value("Data conflicts with an existing or referenced record"));
    }

    @Test
    void lockConflictsReturnConflict() throws Exception {
        UUID id = UUID.randomUUID();
        when(service.publish(id)).thenThrow(new CannotAcquireLockException("row locked"));

        mvc.perform(post("/api/v1/assessment/{id}/publish", id))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));
    }

    @Test
    void unexpectedRuntimeErrorReturnsGenericServerError() throws Exception {
        UUID id = UUID.randomUUID();
        when(service.publish(id)).thenThrow(new IllegalStateException("internal detail"));

        mvc.perform(post("/api/v1/assessment/{id}/publish", id))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.message").value("An unexpected error occurred"));
    }
}
