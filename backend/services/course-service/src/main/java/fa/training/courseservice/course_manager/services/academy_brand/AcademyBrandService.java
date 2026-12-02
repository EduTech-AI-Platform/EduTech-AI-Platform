package fa.training.courseservice.course_manager.services.academy_brand;

import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.AcademyBrandRequest;
import fa.training.courseservice.course_manager.dtos.responses.AcademyBrandDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.AcademyBrandSummaryResponse;
import fa.training.courseservice.course_manager.utils.AcademyBrandFilter;

public interface AcademyBrandService extends BaseMultiCrudService<
        Long,
        AcademyBrandRequest,
        AcademyBrandSummaryResponse,
        AcademyBrandDetailResponse,
        AcademyBrandFilter> {
}
