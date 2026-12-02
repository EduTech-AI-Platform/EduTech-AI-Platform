package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.base.crud.mapper.BaseMapperConfig;
import fa.training.courseservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.dtos.requests.SlotPatternRequest;
import fa.training.courseservice.course_manager.dtos.responses.SlotPatternDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.SlotPatternSummaryResponse;
import fa.training.courseservice.course_manager.entites.SlotPattern;
import org.mapstruct.BeanMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface SlotPatternMapper extends BaseMultiCrudMapper<
        SlotPattern,
        SlotPatternRequest,
        SlotPatternSummaryResponse,
        SlotPatternDetailResponse> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "academyBrand", ignore = true)
    @Mapping(target = "departmentId", ignore = true)
    @Mapping(target = "departmentCode", ignore = true)
    @Mapping(target = "departmentName", ignore = true)
    @Mapping(target = "slotSections", ignore = true)
    SlotPattern toEntity(SlotPatternRequest dto);

    @Override
    @Mapping(source = "academyBrand.id",   target = "academyBrandId")
    @Mapping(source = "academyBrand.code", target = "academyBrandCode")
    @Mapping(source = "academyBrand.name", target = "academyBrandName")
    @Mapping(source = "departmentId",     target = "departmentId")
    @Mapping(source = "departmentCode",   target = "departmentCode")
    @Mapping(source = "departmentName",   target = "departmentName")
    @Mapping(target = "displayOption", expression = "java(entity.getDisplayOption())")
    SlotPatternSummaryResponse toSummaryResponse(SlotPattern entity);

    @Override
    @Mapping(source = "academyBrand.id",   target = "academyBrandId")
    @Mapping(source = "academyBrand.code", target = "academyBrandCode")
    @Mapping(source = "academyBrand.name", target = "academyBrandName")
    @Mapping(source = "departmentId",     target = "departmentId")
    @Mapping(source = "departmentCode",   target = "departmentCode")
    @Mapping(source = "departmentName",   target = "departmentName")
    @Mapping(target = "displayOption", expression = "java(entity.getDisplayOption())")
    @Mapping(source = "slotSections",      target = "slotSections")
    SlotPatternDetailResponse toDetailResponse(SlotPattern entity);

    @Override
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    @Mapping(target = "academyBrand", ignore = true)
    @Mapping(target = "departmentId", ignore = true)
    @Mapping(target = "departmentCode", ignore = true)
    @Mapping(target = "departmentName", ignore = true)
    @Mapping(target = "slotSections", ignore = true)
    void update(@MappingTarget SlotPattern entity, SlotPatternRequest dto);
}
