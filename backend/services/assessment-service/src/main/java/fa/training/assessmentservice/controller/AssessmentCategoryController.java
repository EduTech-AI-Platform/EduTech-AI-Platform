package fa.training.assessmentservice.controller;

import fa.training.assessmentservice.base.crud.controller.BaseCrudController;
import fa.training.assessmentservice.base.crud.service.BaseCrudService;
import fa.training.assessmentservice.dto.AssessmentCategoryDTO;
import fa.training.assessmentservice.dto.AssessmentCategoryFilter;
import fa.training.assessmentservice.service.AssessmentCategoryService;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/assessment-categories")
@Tag(name = "Assessment Category", description = "APIs for managing assessment categories")
public class AssessmentCategoryController extends BaseCrudController<UUID, AssessmentCategoryDTO, AssessmentCategoryFilter> {

    private final AssessmentCategoryService categoryService;

    @Override
    protected BaseCrudService<UUID, AssessmentCategoryDTO, AssessmentCategoryFilter> getService() {
        return categoryService;
    }
}
