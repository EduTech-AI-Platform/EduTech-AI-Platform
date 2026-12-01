package fa.training.assessmentservice.controller;

import fa.training.assessmentservice.base.crud.controller.BaseCrudController;
import fa.training.assessmentservice.base.crud.service.BaseCrudService;
import fa.training.assessmentservice.dto.ExamPolicyDTO;
import fa.training.assessmentservice.dto.PolicyFilter;
import fa.training.assessmentservice.dto.PolicyMatchRequest;
import java.util.List;
import fa.training.assessmentservice.service.ExamPolicyService;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;
import fa.training.assessmentservice.dto.request.VersionTokenRequest;
import fa.training.assessmentservice.enums.PolicyStatus;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import io.swagger.v3.oas.annotations.Operation;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RequestParam;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/exam-policies")
@Tag(name = "Exam Policy", description = "APIs for managing exam policies")
public class ExamPolicyController extends BaseCrudController<UUID, ExamPolicyDTO, PolicyFilter> {

    private final ExamPolicyService policyService;

    @PostMapping("/matches")
    public ResponseEntity<List<ExamPolicyDTO>> findMatches(@Valid @RequestBody PolicyMatchRequest request) {
        return ResponseEntity.ok(policyService.findMatches(request));
    }

    @Override
    protected BaseCrudService<UUID, ExamPolicyDTO, PolicyFilter> getService() {
        return policyService;
    }

    @GetMapping("/archived")
    public ResponseEntity<Page<ExamPolicyDTO>> getArchived(
            @ParameterObject @PageableDefault Pageable pageable,
            @RequestParam(required = false) String search,
            @ParameterObject @ModelAttribute PolicyFilter filter) {
        return ResponseEntity.ok(policyService.getArchived(pageable, search, filter));
    }

    @Override
    @DeleteMapping("/{id}")
    @Operation(hidden = true)
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED)
                .allow(HttpMethod.GET, HttpMethod.HEAD, HttpMethod.PUT, HttpMethod.PATCH, HttpMethod.OPTIONS)
                .build();
    }

    @PostMapping("/{id}/archive")
    public ResponseEntity<ExamPolicyDTO> archive(@PathVariable UUID id, @Valid @RequestBody VersionTokenRequest request) {
        return ResponseEntity.ok(policyService.changeStatus(id, PolicyStatus.ARCHIVED, request));
    }

    @PostMapping("/{id}/restore")
    public ResponseEntity<ExamPolicyDTO> restore(@PathVariable UUID id, @Valid @RequestBody VersionTokenRequest request) {
        return ResponseEntity.ok(policyService.changeStatus(id, PolicyStatus.ACTIVE, request));
    }

}
