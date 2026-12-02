package fa.training.courseservice.course_manager.services.slot_pattern;

import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.SlotPatternRequest;
import fa.training.courseservice.course_manager.dtos.responses.SlotPatternDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.SlotPatternSummaryResponse;
import fa.training.courseservice.course_manager.utils.SlotPatternFilter;

public interface SlotPatternService extends BaseMultiCrudService<
        Long,
        SlotPatternRequest,
        SlotPatternSummaryResponse,
        SlotPatternDetailResponse,
        SlotPatternFilter> {
}
