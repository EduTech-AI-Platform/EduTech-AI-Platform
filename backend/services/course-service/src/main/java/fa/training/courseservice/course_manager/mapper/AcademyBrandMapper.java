package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.base.crud.mapper.BaseMapperConfig;
import fa.training.courseservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.dtos.requests.AcademyBrandRequest;
import fa.training.courseservice.course_manager.dtos.responses.AcademyBrandDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.AcademyBrandSummaryResponse;
import fa.training.courseservice.course_manager.entites.AcademyBrand;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface AcademyBrandMapper extends BaseMultiCrudMapper<
        AcademyBrand,
        AcademyBrandRequest,
        AcademyBrandSummaryResponse,
        AcademyBrandDetailResponse> {
    @Override
    @IgnoreAuditFields
    AcademyBrand toEntity(AcademyBrandRequest dto);
}
