package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.base.crud.mapper.BaseMapperConfig;
import fa.training.courseservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.dtos.requests.TrainingProgramRequest;
import fa.training.courseservice.course_manager.dtos.responses.TrainingProgramDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingProgramSummaryResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingProgramTopicResponse;
import fa.training.courseservice.course_manager.entites.TrainingProgram;
import fa.training.courseservice.course_manager.entites.TrainingProgramTopic;
import java.util.List;

import org.mapstruct.BeanMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface TrainingProgramMapper extends BaseMultiCrudMapper<
        TrainingProgram,
        TrainingProgramRequest,
        TrainingProgramSummaryResponse,
        TrainingProgramDetailResponse> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "technicalGroup", ignore = true)
    @Mapping(target = "academyBrand", ignore = true)
    @Mapping(target = "sourceProgram", ignore = true)
    @Mapping(target = "programTopics", ignore = true)
    @Mapping(target = "rowVersion", ignore = true)
    TrainingProgram toEntity(TrainingProgramRequest dto);

    @Override
    @Mapping(source = "technicalGroup.id", target = "technicalGroupId")
    @Mapping(source = "technicalGroup.code", target = "technicalGroupCode")
    @Mapping(source = "technicalGroup.name", target = "technicalGroupName")
    @Mapping(source = "academyBrand.id", target = "academyBrandId")
    @Mapping(source = "academyBrand.code", target = "academyBrandCode")
    @Mapping(source = "academyBrand.name", target = "academyBrandName")
    @Mapping(target = "totalTopics", expression = "java(entity.getProgramTopics() != null ? (int) entity.getProgramTopics().stream().filter(link -> Boolean.TRUE.equals(link.getIsActive())).count() : 0)")
    TrainingProgramSummaryResponse toSummaryResponse(TrainingProgram entity);

    @Override
    @Mapping(source = "technicalGroup.id", target = "technicalGroupId")
    @Mapping(source = "technicalGroup.code", target = "technicalGroupCode")
    @Mapping(source = "technicalGroup.name", target = "technicalGroupName")
    @Mapping(source = "academyBrand.id", target = "academyBrandId")
    @Mapping(source = "academyBrand.code", target = "academyBrandCode")
    @Mapping(source = "academyBrand.name", target = "academyBrandName")
    @Mapping(source = "sourceProgram.id", target = "sourceProgramId")
    @Mapping(source = "sourceProgram.code", target = "sourceProgramCode")
    @Mapping(source = "sourceProgram.version", target = "sourceProgramVersion")
    @Mapping(source = "programTopics", target = "programTopics")
    @Mapping(target = "totalTopics", expression = "java(entity.getProgramTopics() != null ? (int) entity.getProgramTopics().stream().filter(link -> Boolean.TRUE.equals(link.getIsActive())).count() : 0)")
    @Mapping(target = "totalSessions", constant = "0")
    @Mapping(target = "totalDurationMinutes", constant = "0L")
    TrainingProgramDetailResponse toDetailResponse(TrainingProgram entity);

    @Mapping(source = "topic.id", target = "topicId")
    @Mapping(source = "topic.code", target = "topicCode")
    @Mapping(source = "topic.version", target = "topicVersion")
    @Mapping(source = "topic.name", target = "topicName")
    @Mapping(target = "totalSessions", constant = "0")
    @Mapping(target = "totalDurationMinutes", constant = "0L")
    TrainingProgramTopicResponse toTopicResponse(TrainingProgramTopic programTopic);

    default List<TrainingProgramTopicResponse> toTopicResponses(List<TrainingProgramTopic> links) {
        if (links == null) return List.of();
        return links.stream().filter(link -> Boolean.TRUE.equals(link.getIsActive()))
                .map(this::toTopicResponse).toList();
    }

    @Override
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    @Mapping(target = "technicalGroup", ignore = true)
    @Mapping(target = "academyBrand", ignore = true)
    @Mapping(target = "sourceProgram", ignore = true)
    @Mapping(target = "programTopics", ignore = true)
    @Mapping(target = "rowVersion", ignore = true)
    @Mapping(target = "id", ignore = true)
    void update(@MappingTarget TrainingProgram entity, TrainingProgramRequest dto);
}
