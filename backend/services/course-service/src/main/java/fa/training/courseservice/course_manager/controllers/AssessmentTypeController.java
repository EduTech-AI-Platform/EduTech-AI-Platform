package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.base.BaseMultiCrudDataIoController;
import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.AssessmentTypeRequest;
import fa.training.courseservice.course_manager.dtos.responses.AssessmentTypeDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.AssessmentTypeSummaryResponse;
import fa.training.courseservice.course_manager.entites.AssessmentType;
import fa.training.courseservice.course_manager.repositories.AssessmentTypeRepository;
import fa.training.courseservice.course_manager.services.assessment_type.AssessmentTypeService;
import fa.training.courseservice.course_manager.utils.AssessmentTypeFilter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/assessment-types")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Assessment Type", description = "APIs for managing assessment types")
public class AssessmentTypeController
        extends BaseMultiCrudDataIoController<
                AssessmentType,
                Long,
                AssessmentTypeRequest,
                AssessmentTypeSummaryResponse,
                AssessmentTypeDetailResponse,
                AssessmentTypeFilter> {

    AssessmentTypeService assessmentTypeService;
    AssessmentTypeRepository assessmentTypeRepository;

    @Override
    protected BaseMultiCrudService<Long, AssessmentTypeRequest, AssessmentTypeSummaryResponse, AssessmentTypeDetailResponse, AssessmentTypeFilter> getService() {
        return assessmentTypeService;
    }

    @Override
    protected BaseCrudRepository<AssessmentType, Long> getRepository() {
        return assessmentTypeRepository;
    }

    @Override
    protected Class<AssessmentType> getEntityClass() {
        return AssessmentType.class;
    }
}
