package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.base.crud.mapper.BaseMapperConfig;
import fa.training.courseservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.dtos.requests.TopicChapterRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicChapterDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicChapterSummaryResponse;
import fa.training.courseservice.course_manager.entites.TopicChapter;
import org.mapstruct.BeanMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface TopicChapterMapper extends BaseMultiCrudMapper<
        TopicChapter,
        TopicChapterRequest,
        TopicChapterSummaryResponse,
        TopicChapterDetailResponse> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "topic.id", source = "topicId")
    TopicChapter toEntity(TopicChapterRequest dto);

    @Override
    @Mapping(target = "topicId", source = "topic.id")
    @Mapping(target = "topicName", source = "topic.name")
    TopicChapterSummaryResponse toSummaryResponse(TopicChapter entity);

    @Override
    @Mapping(target = "topicId", source = "topic.id")
    @Mapping(target = "topicName", source = "topic.name")
    TopicChapterDetailResponse toDetailResponse(TopicChapter entity);

    @Override
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    @Mapping(target = "topic.id", source = "topicId")
    void update(@MappingTarget TopicChapter entity, TopicChapterRequest dto);
}
