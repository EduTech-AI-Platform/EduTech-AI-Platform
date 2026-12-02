package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.base.crud.mapper.BaseMapperConfig;
import fa.training.courseservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.dtos.requests.TopicActivityRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicActivityDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicActivitySummaryResponse;
import fa.training.courseservice.course_manager.entites.TopicActivity;
import org.mapstruct.BeanMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface TopicActivityMapper extends BaseMultiCrudMapper<
        TopicActivity,
        TopicActivityRequest,
        TopicActivitySummaryResponse,
        TopicActivityDetailResponse> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "session", ignore = true)
    @Mapping(target = "deliveryType", ignore = true)
    @Mapping(target = "trainingFormat", ignore = true)
    TopicActivity toEntity(TopicActivityRequest dto);

    @Override
    @Mapping(source = "session.id", target = "sessionId")
    @Mapping(source = "deliveryType.id", target = "deliveryTypeId")
    @Mapping(source = "deliveryType.code", target = "deliveryTypeCode")
    @Mapping(source = "deliveryType.name", target = "deliveryTypeName")
    @Mapping(source = "trainingFormat.id", target = "trainingFormatId")
    @Mapping(source = "trainingFormat.code", target = "trainingFormatCode")
    @Mapping(source = "trainingFormat.name", target = "trainingFormatName")
    TopicActivitySummaryResponse toSummaryResponse(TopicActivity entity);

    @Override
    @Mapping(source = "session.id", target = "sessionId")
    @Mapping(source = "deliveryType.id", target = "deliveryTypeId")
    @Mapping(source = "deliveryType.code", target = "deliveryTypeCode")
    @Mapping(source = "deliveryType.name", target = "deliveryTypeName")
    @Mapping(source = "trainingFormat.id", target = "trainingFormatId")
    @Mapping(source = "trainingFormat.code", target = "trainingFormatCode")
    @Mapping(source = "trainingFormat.name", target = "trainingFormatName")
    TopicActivityDetailResponse toDetailResponse(TopicActivity entity);

    @Override
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    @Mapping(target = "session", ignore = true)
    @Mapping(target = "deliveryType", ignore = true)
    @Mapping(target = "trainingFormat", ignore = true)
    void update(@MappingTarget TopicActivity entity, TopicActivityRequest dto);
}
