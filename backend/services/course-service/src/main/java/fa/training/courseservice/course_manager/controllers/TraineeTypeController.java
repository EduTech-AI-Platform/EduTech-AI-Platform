package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.base.BaseMultiCrudDataIoController;
import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.TraineeTypeRequest;
import fa.training.courseservice.course_manager.dtos.responses.TraineeTypeDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TraineeTypeSummaryResponse;
import fa.training.courseservice.course_manager.entites.TraineeType;
import fa.training.courseservice.course_manager.repositories.TraineeTypeRepository;
import fa.training.courseservice.course_manager.services.trainee_type.TraineeTypeService;
import fa.training.courseservice.course_manager.utils.TraineeTypeFilter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/trainee-types")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Trainee Type", description = "APIs for managing trainee types")
public class TraineeTypeController
        extends BaseMultiCrudDataIoController<
                TraineeType,
                Long,
                TraineeTypeRequest,
                TraineeTypeSummaryResponse,
                TraineeTypeDetailResponse,
                TraineeTypeFilter> {

    TraineeTypeService traineeTypeService;
    TraineeTypeRepository traineeTypeRepository;

    @Override
    protected BaseMultiCrudService<Long, TraineeTypeRequest, TraineeTypeSummaryResponse, TraineeTypeDetailResponse, TraineeTypeFilter> getService() {
        return traineeTypeService;
    }

    @Override
    protected BaseCrudRepository<TraineeType, Long> getRepository() {
        return traineeTypeRepository;
    }

    @Override
    protected Class<TraineeType> getEntityClass() {
        return TraineeType.class;
    }
}