package fa.training.courseservice.course_manager.services.delivery_type;

import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.DeliveryTypeRequest;
import fa.training.courseservice.course_manager.dtos.responses.DeliveryTypeDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.DeliveryTypeSummaryResponse;
import fa.training.courseservice.course_manager.utils.DeliveryTypeFilter;

public interface DeliveryTypeService extends BaseMultiCrudService<
        Long,
        DeliveryTypeRequest,
        DeliveryTypeSummaryResponse,
        DeliveryTypeDetailResponse,
        DeliveryTypeFilter> {
}
