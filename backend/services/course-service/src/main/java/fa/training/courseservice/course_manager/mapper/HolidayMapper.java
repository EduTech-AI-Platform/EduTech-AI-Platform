package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.base.crud.mapper.BaseMapperConfig;
import fa.training.courseservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.dtos.requests.HolidayRequest;
import fa.training.courseservice.course_manager.dtos.responses.HolidayDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.HolidaySummaryResponse;
import fa.training.courseservice.course_manager.entites.Holiday;
import org.mapstruct.BeanMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface HolidayMapper extends BaseMultiCrudMapper<
        Holiday,
        HolidayRequest,
        HolidaySummaryResponse,
        HolidayDetailResponse> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "academyBrand", ignore = true)
    Holiday toEntity(HolidayRequest dto);

    @Override
    @Mapping(source = "academyBrand.id",   target = "academyBrandId")
    @Mapping(source = "academyBrand.code", target = "academyBrandCode")
    @Mapping(source = "academyBrand.name", target = "academyBrandName")
    HolidaySummaryResponse toSummaryResponse(Holiday entity);

    @Override
    @Mapping(source = "academyBrand.id",   target = "academyBrandId")
    @Mapping(source = "academyBrand.code", target = "academyBrandCode")
    @Mapping(source = "academyBrand.name", target = "academyBrandName")
    HolidayDetailResponse toDetailResponse(Holiday entity);

    @Override
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    @Mapping(target = "academyBrand", ignore = true)
    void update(@MappingTarget Holiday entity, HolidayRequest dto);
}
