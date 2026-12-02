package fa.training.courseservice.course_manager.services.trainee_type;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.base.BaseMultiCrudServiceImpl;
import fa.training.courseservice.course_manager.dtos.requests.TraineeTypeRequest;
import fa.training.courseservice.course_manager.dtos.responses.TraineeTypeDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TraineeTypeSummaryResponse;
import fa.training.courseservice.course_manager.entites.TraineeType;
import fa.training.courseservice.course_manager.mapper.TraineeTypeMapper;
import fa.training.courseservice.course_manager.repositories.TraineeTypeRepository;
import fa.training.courseservice.course_manager.utils.TraineeTypeFilter;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TraineeTypeServiceImpl
        extends BaseMultiCrudServiceImpl<TraineeType, Long, TraineeTypeRequest, TraineeTypeSummaryResponse, TraineeTypeDetailResponse, TraineeTypeFilter>
        implements TraineeTypeService {

    TraineeTypeMapper traineeTypeMapper;
    TraineeTypeRepository traineeTypeRepository;

    @Override
    protected BaseCrudRepository<TraineeType, Long> getRepository() {
        return traineeTypeRepository;
    }

    @Override
    protected BaseMultiCrudMapper<TraineeType, TraineeTypeRequest, TraineeTypeSummaryResponse, TraineeTypeDetailResponse> getMapper() {
        return traineeTypeMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"code", "name"};
    }

    @Override
    protected void beforeCreate(TraineeType entity, TraineeTypeRequest request, ValidationContext ctx) {
        if (traineeTypeRepository.existsByCode(request.getCode())) {
            ctx.add("code", "Trainee type code already exists");
        }
        if (traineeTypeRepository.existsByName(request.getName())) {
            ctx.add("name", "Trainee type name already exists");
        }
    }

    @Override
    protected void beforeUpdate(TraineeType entity, TraineeTypeRequest request, ValidationContext ctx) {
        if (request.getCode() != null
                && !request.getCode().equals(entity.getCode())
                && traineeTypeRepository.existsByCodeAndIdNot(request.getCode(), entity.getId())) {
            ctx.add("code", "Trainee type code already exists");
        }

        if (request.getName() != null
                && !request.getName().equals(entity.getName())
                && traineeTypeRepository.existsByNameAndIdNot(request.getName(), entity.getId())) {
            ctx.add("name", "Trainee type name already exists");
        }
    }
}
