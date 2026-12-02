package fa.training.courseservice.course_manager.services.assessment_type;

import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.AssessmentTypeRequest;
import fa.training.courseservice.course_manager.dtos.responses.AssessmentTypeDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.AssessmentTypeSummaryResponse;
import fa.training.courseservice.course_manager.utils.AssessmentTypeFilter;

public interface AssessmentTypeService extends BaseMultiCrudService<
        Long,
        AssessmentTypeRequest,
        AssessmentTypeSummaryResponse,
        AssessmentTypeDetailResponse,
        AssessmentTypeFilter> {
}
