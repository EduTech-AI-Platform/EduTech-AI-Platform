package fa.training.assessmentservice.mapper;

import fa.training.assessmentservice.base.crud.mapper.*;
import fa.training.assessmentservice.domain.QuestionBank;
import fa.training.assessmentservice.dto.QuestionBankDTO;
import org.mapstruct.*;

@Mapper(config = BaseMapperConfig.class)
public interface QuestionBankMapper extends BaseCrudMapper<QuestionBank, QuestionBankDTO> {
    @Override
    @IgnoreAuditFields
    @Mapping(target = "lockVersion", ignore = true)
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "isActive", ignore = true)
    @Mapping(target = "tags", ignore = true)
    @Mapping(target = "normalizedName", ignore = true)
    @Mapping(target = "questionType", source = "questionType")
    QuestionBank toEntity(QuestionBankDTO dto);

    @Override
    @IgnoreAuditFields
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    @Mapping(target = "lockVersion", ignore = true)
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "isActive", ignore = true)
    @Mapping(target = "tags", ignore = true)
    @Mapping(target = "questionType", ignore = true)
    @Mapping(target = "shared", ignore = true)
    @Mapping(target = "normalizedName", ignore = true)
    void update(@MappingTarget QuestionBank entity, QuestionBankDTO dto);

    @Override
    @Mapping(target = "questionType", source = "questionType")
    @Mapping(target = "tagIds", expression = "java(entity.getTags().stream().map(fa.training.assessmentservice.domain.Tag::getId).collect(java.util.stream.Collectors.toSet()))")
    QuestionBankDTO toResponse(QuestionBank entity);

}
