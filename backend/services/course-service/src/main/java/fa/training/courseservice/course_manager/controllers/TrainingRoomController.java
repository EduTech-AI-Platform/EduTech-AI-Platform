package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.base.BaseMultiCrudDataIoController;
import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.TrainingRoomRequest;
import fa.training.courseservice.course_manager.dtos.responses.TrainingRoomDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingRoomSummaryResponse;
import fa.training.courseservice.course_manager.entites.TrainingRoom;
import fa.training.courseservice.course_manager.repositories.TrainingRoomRepository;
import fa.training.courseservice.course_manager.services.training_room.TrainingRoomService;
import fa.training.courseservice.course_manager.utils.TrainingRoomFilter;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/training-rooms")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Training Room", description = "APIs for managing training rooms and venues")
public class TrainingRoomController
        extends BaseMultiCrudDataIoController<
                TrainingRoom,
                Long,
                TrainingRoomRequest,
                TrainingRoomSummaryResponse,
                TrainingRoomDetailResponse,
                TrainingRoomFilter> {

    TrainingRoomService trainingRoomService;
    TrainingRoomRepository trainingRoomRepository;

    @Override
    protected BaseCrudRepository<TrainingRoom, Long> getRepository() {
        return trainingRoomRepository;
    }

    @Override
    protected Class<TrainingRoom> getEntityClass() {
        return TrainingRoom.class;
    }

    @Override
    protected BaseMultiCrudService<Long, TrainingRoomRequest, TrainingRoomSummaryResponse, TrainingRoomDetailResponse, TrainingRoomFilter> getService() {
        return trainingRoomService;
    }

    @GetMapping("/active")
    @Operation(summary = "Get active rooms for selection in calendar")
    public ResponseEntity<List<TrainingRoomSummaryResponse>> getActiveRooms() {
        return ResponseEntity.ok(trainingRoomService.getActiveRooms());
    }
}

