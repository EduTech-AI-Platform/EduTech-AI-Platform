package fa.training.assessmentservice.controller;

import fa.training.assessmentservice.base.crud.controller.BaseCrudController;
import fa.training.assessmentservice.base.crud.service.BaseCrudService;
import fa.training.assessmentservice.dto.AssessmentDTO;
import fa.training.assessmentservice.dto.AssessmentAvailabilityRequest;
import fa.training.assessmentservice.dto.AssessmentAvailabilityResponse;
import fa.training.assessmentservice.dto.AssessmentFilter;
import fa.training.assessmentservice.dto.AssessmentQuestionCandidateDTO;
import fa.training.assessmentservice.dto.AssessmentQuestionSelectionRequest;
import fa.training.assessmentservice.dto.AssessmentBankQuestionStatsRequest;
import fa.training.assessmentservice.dto.AssessmentBankQuestionStatsDTO;
import fa.training.assessmentservice.enums.QuestionEnums.Difficulty;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.service.AssessmentService;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.security.MonolithTenantAuthorization;
import fa.training.assessmentservice.base.crud.dto.OnCreate;
import fa.training.assessmentservice.base.crud.dto.OnUpdate;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.validation.annotation.Validated;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.UUID;
import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/assessment")
@Tag(name = "Assessment", description = "APIs for managing assessments")
public class AssessmentController extends BaseCrudController<UUID, AssessmentDTO, AssessmentFilter> {
    private final AssessmentService assessmentService;
    private final MonolithTenantAuthorization tenantAuthorization;

    @Override
    protected BaseCrudService<UUID, AssessmentDTO, AssessmentFilter> getService() {
        return assessmentService;
    }

    @Override
    @PostMapping
    public ResponseEntity<AssessmentDTO> create(
            @Validated(OnCreate.class) @RequestBody AssessmentDTO request) {
        tenantAuthorization.assertCanAssign(CurrentActor.require(), request.getTenantId());
        return ResponseEntity.ok(assessmentService.create(request));
    }

    @Override
    @PutMapping("/{id}")
    public ResponseEntity<AssessmentDTO> update(
            @PathVariable UUID id,
            @Validated(OnUpdate.class) @RequestBody AssessmentDTO request) {
        AssessmentDTO current = assessmentService.getById(id);
        Long tenantId = request.getTenantId() == null ? current.getTenantId() : request.getTenantId();
        tenantAuthorization.assertCanAssign(CurrentActor.require(), tenantId);
        return ResponseEntity.ok(assessmentService.update(id, request));
    }

    @PostMapping("/availability")
    public ResponseEntity<AssessmentAvailabilityResponse> checkAvailability(
            @RequestBody AssessmentAvailabilityRequest request) {
        return ResponseEntity.ok(assessmentService.checkAvailability(request));
    }

    @PostMapping("/question-bank-stats")
    public ResponseEntity<List<AssessmentBankQuestionStatsDTO>> getQuestionBankStats(
            @Valid @RequestBody AssessmentBankQuestionStatsRequest request) {
        return ResponseEntity.ok(assessmentService.getBankQuestionStats(request));
    }

    @GetMapping("/{id}/question-candidates")
    public ResponseEntity<Page<AssessmentQuestionCandidateDTO>> getQuestionCandidates(
            @PathVariable UUID id,
            @RequestParam UUID bankId,
            @RequestParam(required = false) QuestionType type,
            @RequestParam(required = false) Difficulty difficulty,
            @RequestParam(required = false) String search,
            Pageable pageable) {
        return ResponseEntity.ok(assessmentService.getQuestionCandidates(
                id, bankId, type, difficulty, search, pageable));
    }

    @GetMapping("/{id}/questions")
    public ResponseEntity<List<AssessmentQuestionCandidateDTO>> getSelectedQuestions(@PathVariable UUID id) {
        return ResponseEntity.ok(assessmentService.getSelectedQuestions(id));
    }

    @PutMapping("/{id}/questions")
    public ResponseEntity<List<AssessmentQuestionCandidateDTO>> replaceSelectedQuestions(
            @PathVariable UUID id, @RequestBody AssessmentQuestionSelectionRequest request) {
        return ResponseEntity.ok(assessmentService.replaceSelectedQuestions(id, request));
    }

    @PostMapping("/{id}/questions/random-fill")
    public ResponseEntity<List<AssessmentQuestionCandidateDTO>> fillRandomQuestions(@PathVariable UUID id) {
        return ResponseEntity.ok(assessmentService.fillRandomQuestions(id));
    }

    @PostMapping("/{id}/publish")
    public ResponseEntity<AssessmentDTO> publish(@PathVariable UUID id) {
        return ResponseEntity.ok(assessmentService.publish(id));
    }

    @PostMapping("/{id}/duplicate")
    public ResponseEntity<AssessmentDTO> duplicate(@PathVariable UUID id) {
        AssessmentDTO source = assessmentService.getById(id);
        tenantAuthorization.assertCanAssign(CurrentActor.require(), source.getTenantId());
        return ResponseEntity.status(HttpStatus.CREATED).body(assessmentService.duplicate(id));
    }

    @GetMapping("/{id}/versions")
    public ResponseEntity<List<AssessmentDTO>> getVersions(@PathVariable UUID id) {
        return ResponseEntity.ok(assessmentService.getVersions(id));
    }
}
