package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.base.crud.mapper.BaseMapperConfig;
import fa.training.courseservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.dtos.requests.AssessmentTypeRequest;
import fa.training.courseservice.course_manager.dtos.responses.AssessmentTypeDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.AssessmentTypeSummaryResponse;
import fa.training.courseservice.course_manager.entites.AssessmentType;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface AssessmentTypeMapper extends
        BaseMultiCrudMapper<AssessmentType, AssessmentTypeRequest, AssessmentTypeSummaryResponse, AssessmentTypeDetailResponse> {

    @Override
    @IgnoreAuditFields
    AssessmentType toEntity(AssessmentTypeRequest dto);
}
