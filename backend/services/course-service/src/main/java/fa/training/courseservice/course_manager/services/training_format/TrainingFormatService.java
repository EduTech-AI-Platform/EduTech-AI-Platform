package fa.training.courseservice.course_manager.services.training_format;

import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.TrainingFormatRequest;
import fa.training.courseservice.course_manager.dtos.responses.TrainingFormatDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingFormatSummaryResponse;
import fa.training.courseservice.course_manager.utils.TrainingFormatFilter;

public interface TrainingFormatService extends BaseMultiCrudService<
        Long,
        TrainingFormatRequest,
        TrainingFormatSummaryResponse,
        TrainingFormatDetailResponse,
        TrainingFormatFilter> {
}
