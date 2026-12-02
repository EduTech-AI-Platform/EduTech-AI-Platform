package fa.training.courseservice.course_manager.services.training_room;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.base.BaseMultiCrudServiceImpl;
import fa.training.courseservice.course_manager.dtos.requests.TrainingRoomRequest;
import fa.training.courseservice.course_manager.dtos.responses.TrainingRoomDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingRoomSummaryResponse;
import fa.training.courseservice.course_manager.entites.TrainingRoom;
import fa.training.courseservice.course_manager.mapper.TrainingRoomMapper;
import fa.training.courseservice.course_manager.repositories.TrainingRoomRepository;
import fa.training.courseservice.course_manager.utils.TrainingRoomFilter;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TrainingRoomServiceImpl
        extends BaseMultiCrudServiceImpl<TrainingRoom, Long, TrainingRoomRequest, TrainingRoomSummaryResponse, TrainingRoomDetailResponse, TrainingRoomFilter>
        implements TrainingRoomService {

    TrainingRoomMapper trainingRoomMapper;
    TrainingRoomRepository trainingRoomRepository;

    @Override
    protected BaseCrudRepository<TrainingRoom, Long> getRepository() {
        return trainingRoomRepository;
    }

    @Override
    protected BaseMultiCrudMapper<TrainingRoom, TrainingRoomRequest, TrainingRoomSummaryResponse, TrainingRoomDetailResponse> getMapper() {
        return trainingRoomMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"code", "name", "building"};
    }

    @Override
    protected void beforeCreate(TrainingRoom entity, TrainingRoomRequest request, ValidationContext ctx) {
        if (trainingRoomRepository.existsByCode(request.getCode())) {
            ctx.add("code", "Room code already exists");
        }
        if (trainingRoomRepository.existsByName(request.getName())) {
            ctx.add("name", "Room name already exists");
        }
    }

    @Override
    protected void beforeUpdate(TrainingRoom entity, TrainingRoomRequest request, ValidationContext ctx) {
        if (request.getCode() != null
                && !request.getCode().equals(entity.getCode())
                && trainingRoomRepository.existsByCodeAndIdNot(request.getCode(), entity.getId())) {
            ctx.add("code", "Room code already exists");
        }

        if (request.getName() != null
                && !request.getName().equals(entity.getName())
                && trainingRoomRepository.existsByNameAndIdNot(request.getName(), entity.getId())) {
            ctx.add("name", "Room name already exists");
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<TrainingRoomSummaryResponse> getActiveRooms() {
        return trainingRoomRepository.findByIsActiveTrueOrderByDisplayOrderAscNameAsc().stream()
                .map(trainingRoomMapper::toSummaryResponse)
                .collect(Collectors.toList());
    }
}

