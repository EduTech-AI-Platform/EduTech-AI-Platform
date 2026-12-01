package fa.training.assessmentservice.controller;

import fa.training.assessmentservice.base.crud.controller.BaseCrudController;
import fa.training.assessmentservice.base.crud.service.BaseCrudService;
import fa.training.assessmentservice.dto.RubricCriterionDTO;
import fa.training.assessmentservice.dto.RubricDTO;
import fa.training.assessmentservice.dto.RubricFilter;
import fa.training.assessmentservice.dto.RubricVersionDTO;
import fa.training.assessmentservice.exception.BusinessValidationException;
import fa.training.assessmentservice.exception.error.ValidationErrorResponse;
import fa.training.assessmentservice.service.RubricService;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RequestMapping("/api/v1/rubric")
@RestController
@RequiredArgsConstructor
public class RubricController extends BaseCrudController<UUID, RubricDTO, RubricFilter> {

    private final RubricService rubricService;

    @Override
    protected BaseCrudService<UUID, RubricDTO, RubricFilter> getService() {
        return rubricService;
    }

    //đặt handler trong RubricController để trả 422 riêng cho Rubric
    // Handler cục bộ được ưu tiên trước controller advice dùng chung.
    @ExceptionHandler(BusinessValidationException.class)
    public ResponseEntity<ValidationErrorResponse> handleBusinessValidation(
            BusinessValidationException ex) {

        ValidationErrorResponse response =
                new ValidationErrorResponse(
                        "Validation failed",
                        ex.getErrors()
                );

        // Chỉ áp dụng cho BusinessValidationException của controller Rubric.
        return ResponseEntity.status(422).body(response);
    }

    @GetMapping("/{id}/versions")
    public ResponseEntity<Page<RubricVersionDTO>> getVersions(
            @PathVariable("id") UUID id,

            // Giúp Swagger mô tả các tham số page, size và sort.
            @ParameterObject
            @PageableDefault(
                    size = 20,
                    sort = "versionNumber",
                    direction = Sort.Direction.DESC
            ) Pageable pageable) {

        return ResponseEntity.ok(
                rubricService.getVersions(id, pageable)
        );
    }

    @GetMapping("/{id}/versions/{versionNumber}")
    public ResponseEntity<RubricVersionDTO> getVersion(
            @PathVariable("id") UUID id,
            @PathVariable("versionNumber") Integer versionNumber) {

        return ResponseEntity.ok(
                rubricService.getVersion(id, versionNumber)
        );
    }
}
