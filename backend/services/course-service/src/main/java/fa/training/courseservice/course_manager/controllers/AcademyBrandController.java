package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.base.BaseMultiCrudDataIoController;
import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.AcademyBrandRequest;
import fa.training.courseservice.course_manager.dtos.responses.AcademyBrandDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.AcademyBrandSummaryResponse;
import fa.training.courseservice.course_manager.entites.AcademyBrand;
import fa.training.courseservice.course_manager.repositories.AcademyBrandRepository;
import fa.training.courseservice.course_manager.services.academy_brand.AcademyBrandService;
import fa.training.courseservice.course_manager.utils.AcademyBrandFilter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/academy-brand")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Academy Brand", description = "APIs for managing academy brand")
public class AcademyBrandController
        extends BaseMultiCrudDataIoController<
                AcademyBrand,
                Long,
                AcademyBrandRequest,
                AcademyBrandSummaryResponse,
                AcademyBrandDetailResponse,
                AcademyBrandFilter> {

    AcademyBrandService academyBrandService;
    AcademyBrandRepository academyBrandRepositoty;

    @Override
    protected BaseCrudRepository<AcademyBrand, Long> getRepository() {
        return academyBrandRepositoty;
    }

    @Override
    protected Class<AcademyBrand> getEntityClass() {
        return AcademyBrand.class;
    }

    @Override
    protected BaseMultiCrudService<Long, AcademyBrandRequest, AcademyBrandSummaryResponse, AcademyBrandDetailResponse, AcademyBrandFilter> getService() {
        return academyBrandService;
    }
}
