package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.base.crud.mapper.BaseMapperConfig;
import fa.training.courseservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.dtos.requests.SlotSectionRequest;
import fa.training.courseservice.course_manager.dtos.responses.SlotSectionDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.SlotSectionSummaryResponse;
import fa.training.courseservice.course_manager.entites.SlotSection;
import org.mapstruct.BeanMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface SlotSectionMapper extends BaseMultiCrudMapper<
        SlotSection,
        SlotSectionRequest,
        SlotSectionSummaryResponse,
        SlotSectionDetailResponse> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "slotPattern", ignore = true)
    SlotSection toEntity(SlotSectionRequest dto);

    @Override
    @Mapping(source = "slotPattern.id",   target = "slotPatternId")
    @Mapping(target = "durationMinutes", expression = "java(entity.getDurationMinutes())")
    SlotSectionSummaryResponse toSummaryResponse(SlotSection entity);

    @Override
    @Mapping(source = "slotPattern.id",   target = "slotPatternId")
    @Mapping(source = "slotPattern.code", target = "slotPatternCode")
    @Mapping(source = "slotPattern.name", target = "slotPatternName")
    @Mapping(target = "durationMinutes", expression = "java(entity.getDurationMinutes())")
    SlotSectionDetailResponse toDetailResponse(SlotSection entity);

    @Override
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    @Mapping(target = "slotPattern", ignore = true)
    void update(@MappingTarget SlotSection entity, SlotSectionRequest dto);
}
