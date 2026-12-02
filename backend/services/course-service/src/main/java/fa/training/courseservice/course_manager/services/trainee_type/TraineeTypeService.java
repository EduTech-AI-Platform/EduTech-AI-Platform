package fa.training.courseservice.course_manager.services.trainee_type;

import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.TraineeTypeRequest;
import fa.training.courseservice.course_manager.dtos.responses.TraineeTypeDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TraineeTypeSummaryResponse;
import fa.training.courseservice.course_manager.utils.TraineeTypeFilter;

public interface TraineeTypeService extends BaseMultiCrudService<
        Long,
        TraineeTypeRequest,
        TraineeTypeSummaryResponse,
        TraineeTypeDetailResponse,
        TraineeTypeFilter> {
}