package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.base.crud.mapper.BaseMapperConfig;
import fa.training.courseservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.dtos.requests.TopicSessionRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicSessionDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicSessionSummaryResponse;
import fa.training.courseservice.course_manager.entites.TopicSession;
import org.mapstruct.BeanMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface TopicSessionMapper extends BaseMultiCrudMapper<
        TopicSession,
        TopicSessionRequest,
        TopicSessionSummaryResponse,
        TopicSessionDetailResponse> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "chapter.id", source = "chapterId")
    TopicSession toEntity(TopicSessionRequest dto);

    @Override
    @Mapping(target = "chapterId", source = "chapter.id")
    @Mapping(target = "chapterName", source = "chapter.name")
    @Mapping(target = "topicId", source = "chapter.topic.id")
    @Mapping(target = "topicName", source = "chapter.topic.name")
    TopicSessionSummaryResponse toSummaryResponse(TopicSession entity);

    @Override
    @Mapping(target = "chapterId", source = "chapter.id")
    @Mapping(target = "chapterName", source = "chapter.name")
    @Mapping(target = "topicId", source = "chapter.topic.id")
    @Mapping(target = "topicName", source = "chapter.topic.name")
    TopicSessionDetailResponse toDetailResponse(TopicSession entity);

    @Override
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    @Mapping(target = "chapter.id", source = "chapterId")
    void update(@MappingTarget TopicSession entity, TopicSessionRequest dto);
}
