package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.base.crud.mapper.BaseMapperConfig;
import fa.training.courseservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.dtos.requests.TopicRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicSummaryResponse;
import fa.training.courseservice.course_manager.entites.Topic;
import org.mapstruct.BeanMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface TopicMapper extends BaseMultiCrudMapper<
        Topic,
        TopicRequest,
        TopicSummaryResponse,
        TopicDetailResponse> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "technicalGroup", ignore = true)
    @Mapping(target = "sourceTopic", ignore = true)
    Topic toEntity(TopicRequest dto);

    @Override
    @Mapping(source = "technicalGroup.id", target = "technicalGroupId")
    @Mapping(source = "technicalGroup.code", target = "technicalGroupCode")
    @Mapping(source = "technicalGroup.name", target = "technicalGroupName")
    TopicSummaryResponse toSummaryResponse(Topic entity);

    @Override
    @Mapping(source = "technicalGroup.id", target = "technicalGroupId")
    @Mapping(source = "technicalGroup.code", target = "technicalGroupCode")
    @Mapping(source = "technicalGroup.name", target = "technicalGroupName")
    @Mapping(source = "sourceTopic.id", target = "sourceTopicId")
    @Mapping(source = "sourceTopic.code", target = "sourceTopicCode")
    @Mapping(source = "sourceTopic.version", target = "sourceTopicVersion")
    TopicDetailResponse toDetailResponse(Topic entity);

    @Override
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    @Mapping(target = "technicalGroup", ignore = true)
    @Mapping(target = "sourceTopic", ignore = true)
    void update(@MappingTarget Topic entity, TopicRequest dto);
}
