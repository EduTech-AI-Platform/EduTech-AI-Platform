package fa.training.assessmentservice.mapper;

import fa.training.assessmentservice.base.crud.mapper.BaseCrudMapper;
import fa.training.assessmentservice.base.crud.mapper.BaseMapperConfig;
import fa.training.assessmentservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.assessmentservice.domain.AssessmentCategory;
import fa.training.assessmentservice.dto.AssessmentCategoryDTO;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface AssessmentCategoryMapper extends BaseCrudMapper<AssessmentCategory, AssessmentCategoryDTO> {

    @Override
    @IgnoreAuditFields
    AssessmentCategory toEntity(AssessmentCategoryDTO dto);
}
