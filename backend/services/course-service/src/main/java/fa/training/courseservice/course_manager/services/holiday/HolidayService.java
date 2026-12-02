package fa.training.courseservice.course_manager.services.holiday;

import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.HolidayRequest;
import fa.training.courseservice.course_manager.dtos.responses.HolidayDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.HolidaySummaryResponse;
import fa.training.courseservice.course_manager.utils.HolidayFilter;

public interface HolidayService extends BaseMultiCrudService<
        Long,
        HolidayRequest,
        HolidaySummaryResponse,
        HolidayDetailResponse,
        HolidayFilter> {
}
