package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.base.BaseMultiCrudDataIoController;
import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.HolidayRequest;
import fa.training.courseservice.course_manager.dtos.responses.HolidayDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.HolidaySummaryResponse;
import fa.training.courseservice.course_manager.entites.Holiday;
import fa.training.courseservice.course_manager.repositories.HolidayRepository;
import fa.training.courseservice.course_manager.services.holiday.HolidayService;
import fa.training.courseservice.course_manager.utils.HolidayFilter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/holidays")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Holiday", description = "APIs for managing holidays")
public class HolidayController
        extends BaseMultiCrudDataIoController<
                Holiday,
                Long,
                HolidayRequest,
                HolidaySummaryResponse,
                HolidayDetailResponse,
                HolidayFilter> {

    HolidayService holidayService;
    HolidayRepository holidayRepository;

    @Override
    protected BaseCrudRepository<Holiday, Long> getRepository() {
        return holidayRepository;
    }

    @Override
    protected Class<Holiday> getEntityClass() {
        return Holiday.class;
    }

    @Override
    protected BaseMultiCrudService<Long, HolidayRequest, HolidaySummaryResponse, HolidayDetailResponse, HolidayFilter> getService() {
        return holidayService;
    }
}
