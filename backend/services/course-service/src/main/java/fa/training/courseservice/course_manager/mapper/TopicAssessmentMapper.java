package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.base.crud.mapper.BaseMapperConfig;
import fa.training.courseservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.dtos.requests.TopicAssessmentRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicAssessmentDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicAssessmentSummaryResponse;
import fa.training.courseservice.course_manager.entites.TopicAssessment;
import org.mapstruct.BeanMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface TopicAssessmentMapper extends BaseMultiCrudMapper<
        TopicAssessment,
        TopicAssessmentRequest,
        TopicAssessmentSummaryResponse,
        TopicAssessmentDetailResponse> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "topic", ignore = true)
    @Mapping(target = "assessmentType", ignore = true)
    TopicAssessment toEntity(TopicAssessmentRequest dto);

    @Override
    @Mapping(target = "topicId", source = "topic.id")
    @Mapping(target = "topicCode", source = "topic.code")
    @Mapping(target = "topicVersion", source = "topic.version")
    @Mapping(target = "topicName", source = "topic.name")
    @Mapping(target = "assessmentTypeId", source = "assessmentType.id")
    @Mapping(target = "assessmentTypeCode", source = "assessmentType.code")
    @Mapping(target = "assessmentTypeName", source = "assessmentType.name")
    TopicAssessmentSummaryResponse toSummaryResponse(TopicAssessment entity);

    @Override
    @Mapping(target = "topicId", source = "topic.id")
    @Mapping(target = "topicCode", source = "topic.code")
    @Mapping(target = "topicVersion", source = "topic.version")
    @Mapping(target = "topicName", source = "topic.name")
    @Mapping(target = "assessmentTypeId", source = "assessmentType.id")
    @Mapping(target = "assessmentTypeCode", source = "assessmentType.code")
    @Mapping(target = "assessmentTypeName", source = "assessmentType.name")
    TopicAssessmentDetailResponse toDetailResponse(TopicAssessment entity);

    @Override
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    @Mapping(target = "topic", ignore = true)
    @Mapping(target = "assessmentType", ignore = true)
    void update(@MappingTarget TopicAssessment entity, TopicAssessmentRequest dto);
}
