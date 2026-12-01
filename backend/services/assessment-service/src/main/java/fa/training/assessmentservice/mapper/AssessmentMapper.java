package fa.training.assessmentservice.mapper;

import fa.training.assessmentservice.base.crud.mapper.BaseCrudMapper;
import fa.training.assessmentservice.base.crud.mapper.BaseMapperConfig;
import fa.training.assessmentservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.assessmentservice.domain.Assessment;
import fa.training.assessmentservice.domain.QuestionBank;
import fa.training.assessmentservice.dto.AssessmentBankDTO;
import fa.training.assessmentservice.dto.AssessmentDTO;
import org.mapstruct.*;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface AssessmentMapper extends BaseCrudMapper<Assessment, AssessmentDTO> {
    @Override
    @IgnoreAuditFields
    @Mapping(target = "category", ignore = true)
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "banks", ignore = true)
    @Mapping(target = "seriesId", ignore = true)
    @Mapping(target = "versionNumber", ignore = true)
    Assessment toEntity(AssessmentDTO dto);

    @Override
    @Mapping(target = "categoryId", source = "category.id")
    @Mapping(target = "categoryName", source = "category.name")
    @Mapping(target = "banks", ignore = true)
    AssessmentDTO toResponse(Assessment entity);

    @Override
    @IgnoreAuditFields
    @Mapping(target = "category", ignore = true)
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "banks", ignore = true)
    @Mapping(target = "seriesId", ignore = true)
    @Mapping(target = "versionNumber", ignore = true)
    @BeanMapping(nullValuePropertyMappingStrategy =
            NullValuePropertyMappingStrategy.IGNORE)
    void update(@MappingTarget Assessment entity, AssessmentDTO dto);

    @AfterMapping
    default void mapBanks(Assessment entity, @MappingTarget AssessmentDTO dto) {
        dto.setBanks(entity.getBanks().stream().map(source -> {
            AssessmentBankDTO bank = new AssessmentBankDTO();
            QuestionBank linkedBank = source.getBank();
            bank.setBankId(source.getBankId() != null ? source.getBankId()
                    : linkedBank != null ? linkedBank.getId() : null);
            if (linkedBank != null) {
                bank.setBankName(linkedBank.getName());
            } else {
                bank.setBankName("Question bank no longer exists");
            }
            bank.setQuestionCount(source.getQuestionCount());
            bank.setEasyCount(source.getEasyCount());
            bank.setMediumCount(source.getMediumCount());
            bank.setHardCount(source.getHardCount());
            return bank;
        }).toList());
    }
}
