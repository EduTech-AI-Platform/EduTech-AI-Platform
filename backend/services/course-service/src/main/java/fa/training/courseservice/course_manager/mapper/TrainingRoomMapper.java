package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.base.crud.mapper.BaseMapperConfig;
import fa.training.courseservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.dtos.requests.TrainingRoomRequest;
import fa.training.courseservice.course_manager.dtos.responses.TrainingRoomDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingRoomSummaryResponse;
import fa.training.courseservice.course_manager.entites.TrainingRoom;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface TrainingRoomMapper extends BaseMultiCrudMapper<
        TrainingRoom,
        TrainingRoomRequest,
        TrainingRoomSummaryResponse,
        TrainingRoomDetailResponse> {

    @Override
    @IgnoreAuditFields
    TrainingRoom toEntity(TrainingRoomRequest dto);
}

