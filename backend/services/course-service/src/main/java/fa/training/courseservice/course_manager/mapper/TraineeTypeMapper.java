package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.base.crud.mapper.BaseMapperConfig;
import fa.training.courseservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.dtos.requests.TraineeTypeRequest;
import fa.training.courseservice.course_manager.dtos.responses.TraineeTypeDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TraineeTypeSummaryResponse;
import fa.training.courseservice.course_manager.entites.TraineeType;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface TraineeTypeMapper extends
        BaseMultiCrudMapper<TraineeType, TraineeTypeRequest, TraineeTypeSummaryResponse, TraineeTypeDetailResponse> {

    @Override
    @IgnoreAuditFields
    TraineeType toEntity(TraineeTypeRequest dto);
}
