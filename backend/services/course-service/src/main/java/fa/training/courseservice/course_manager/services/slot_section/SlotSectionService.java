package fa.training.courseservice.course_manager.services.slot_section;

import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.SlotSectionRequest;
import fa.training.courseservice.course_manager.dtos.responses.SlotSectionDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.SlotSectionSummaryResponse;
import fa.training.courseservice.course_manager.utils.SlotSectionFilter;

public interface SlotSectionService extends BaseMultiCrudService<
        Long,
        SlotSectionRequest,
        SlotSectionSummaryResponse,
        SlotSectionDetailResponse,
        SlotSectionFilter> {
}
