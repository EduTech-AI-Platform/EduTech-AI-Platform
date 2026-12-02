package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.base.BaseMultiCrudDataIoController;
import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.TrainingFormatRequest;
import fa.training.courseservice.course_manager.dtos.responses.TrainingFormatDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingFormatSummaryResponse;
import fa.training.courseservice.course_manager.entites.TrainingFormat;
import fa.training.courseservice.course_manager.repositories.TrainingFormatRepository;
import fa.training.courseservice.course_manager.services.training_format.TrainingFormatService;
import fa.training.courseservice.course_manager.utils.TrainingFormatFilter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/training-formats")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Training Format", description = "APIs for managing training formats")
public class TrainingFormatController
        extends BaseMultiCrudDataIoController<
                TrainingFormat,
                Long,
                TrainingFormatRequest,
                TrainingFormatSummaryResponse,
                TrainingFormatDetailResponse,
                TrainingFormatFilter> {
    TrainingFormatService trainingFormatService;
    TrainingFormatRepository trainingFormatRepository;

    @Override
    protected BaseCrudRepository<TrainingFormat, Long> getRepository() {
        return trainingFormatRepository;
    }

    @Override
    protected Class<TrainingFormat> getEntityClass() {
        return TrainingFormat.class;
    }

    @Override
    protected BaseMultiCrudService<Long, TrainingFormatRequest, TrainingFormatSummaryResponse, TrainingFormatDetailResponse, TrainingFormatFilter> getService() {
        return trainingFormatService;
    }
}
