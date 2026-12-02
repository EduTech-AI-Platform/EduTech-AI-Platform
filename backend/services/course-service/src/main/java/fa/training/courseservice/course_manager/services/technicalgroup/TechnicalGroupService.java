package fa.training.courseservice.course_manager.services.technicalgroup;

import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.TechnicalGroupRequest;
import fa.training.courseservice.course_manager.dtos.responses.TechnicalGroupDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TechnicalGroupSummaryResponse;
import fa.training.courseservice.course_manager.utils.TechnicalGroupFilter;

public interface TechnicalGroupService extends BaseMultiCrudService<
        Long,
        TechnicalGroupRequest,
        TechnicalGroupSummaryResponse,
        TechnicalGroupDetailResponse,
        TechnicalGroupFilter> {
}
