package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.base.crud.mapper.BaseMapperConfig;
import fa.training.courseservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.dtos.requests.TrainingFormatRequest;
import fa.training.courseservice.course_manager.dtos.responses.TrainingFormatDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingFormatSummaryResponse;
import fa.training.courseservice.course_manager.entites.TrainingFormat;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface TrainingFormatMapper extends BaseMultiCrudMapper<
        TrainingFormat,
        TrainingFormatRequest,
        TrainingFormatSummaryResponse,
        TrainingFormatDetailResponse> {

    @Override
    @IgnoreAuditFields
    TrainingFormat toEntity(TrainingFormatRequest dto);
}
