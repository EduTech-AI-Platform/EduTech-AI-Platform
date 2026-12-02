package fa.training.courseservice.course_manager.services.training_room;

import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.TrainingRoomRequest;
import fa.training.courseservice.course_manager.dtos.responses.TrainingRoomDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingRoomSummaryResponse;
import fa.training.courseservice.course_manager.utils.TrainingRoomFilter;

import java.util.List;

public interface TrainingRoomService extends BaseMultiCrudService<
        Long,
        TrainingRoomRequest,
        TrainingRoomSummaryResponse,
        TrainingRoomDetailResponse,
        TrainingRoomFilter> {
    List<TrainingRoomSummaryResponse> getActiveRooms();
}

