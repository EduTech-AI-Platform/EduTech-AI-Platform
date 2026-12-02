package fa.training.courseservice.course_manager.services.training_format;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.base.BaseMultiCrudServiceImpl;
import fa.training.courseservice.course_manager.dtos.requests.TrainingFormatRequest;
import fa.training.courseservice.course_manager.dtos.responses.TrainingFormatDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingFormatSummaryResponse;
import fa.training.courseservice.course_manager.entites.TrainingFormat;
import fa.training.courseservice.course_manager.mapper.TrainingFormatMapper;
import fa.training.courseservice.course_manager.repositories.TrainingFormatRepository;
import fa.training.courseservice.course_manager.utils.TrainingFormatFilter;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TrainingFormatServiceImpl
        extends BaseMultiCrudServiceImpl<TrainingFormat, Long, TrainingFormatRequest, TrainingFormatSummaryResponse, TrainingFormatDetailResponse, TrainingFormatFilter>
        implements TrainingFormatService {
    TrainingFormatMapper trainingFormatMapper;
    TrainingFormatRepository trainingFormatRepository;

    @Override
    protected BaseCrudRepository<TrainingFormat, Long> getRepository() {
        return trainingFormatRepository;
    }

    @Override
    protected BaseMultiCrudMapper<TrainingFormat, TrainingFormatRequest, TrainingFormatSummaryResponse, TrainingFormatDetailResponse> getMapper() {
        return trainingFormatMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"code", "name"};
    }

    @Override
    protected void beforeCreate(TrainingFormat entity, TrainingFormatRequest request, ValidationContext ctx) {

        if (trainingFormatRepository.existsByCode(request.getCode())) {
            ctx.add("code", "Training format code already exists");
        }

        if (trainingFormatRepository.existsByName(request.getName())) {
            ctx.add("name", "Training format name already exists");
        }
    }

    @Override
    protected void beforeUpdate(TrainingFormat entity, TrainingFormatRequest request, ValidationContext ctx) {

        if (request.getCode() != null
                && !request.getCode().equals(entity.getCode())
                && trainingFormatRepository.existsByCodeAndIdNot(request.getCode(), entity.getId())) {

            ctx.add("code", "Training format code already exists");
        }

        if (request.getName() != null
                && !request.getName().equals(entity.getName())
                && trainingFormatRepository.existsByNameAndIdNot(request.getName(), entity.getId())) {

            ctx.add("name", "Training format name already exists");
        }
    }
}
