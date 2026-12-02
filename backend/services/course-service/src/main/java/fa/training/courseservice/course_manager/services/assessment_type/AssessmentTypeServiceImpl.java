package fa.training.courseservice.course_manager.services.assessment_type;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.base.BaseMultiCrudServiceImpl;
import fa.training.courseservice.course_manager.dtos.requests.AssessmentTypeRequest;
import fa.training.courseservice.course_manager.dtos.responses.AssessmentTypeDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.AssessmentTypeSummaryResponse;
import fa.training.courseservice.course_manager.entites.AssessmentType;
import fa.training.courseservice.course_manager.mapper.AssessmentTypeMapper;
import fa.training.courseservice.course_manager.repositories.AssessmentTypeRepository;
import fa.training.courseservice.course_manager.utils.AssessmentTypeFilter;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AssessmentTypeServiceImpl
        extends BaseMultiCrudServiceImpl<AssessmentType, Long, AssessmentTypeRequest, AssessmentTypeSummaryResponse, AssessmentTypeDetailResponse, AssessmentTypeFilter>
        implements AssessmentTypeService {

    AssessmentTypeMapper assessmentTypeMapper;
    AssessmentTypeRepository assessmentTypeRepository;

    @Override
    protected BaseCrudRepository<AssessmentType, Long> getRepository() {
        return assessmentTypeRepository;
    }

    @Override
    protected BaseMultiCrudMapper<AssessmentType, AssessmentTypeRequest, AssessmentTypeSummaryResponse, AssessmentTypeDetailResponse> getMapper() {
        return assessmentTypeMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"code", "name"};
    }

    @Override
    protected void beforeCreate(AssessmentType entity, AssessmentTypeRequest request, ValidationContext ctx) {

        if (assessmentTypeRepository.existsByCode(request.getCode())) {
            ctx.add("code", "Assessment type code already exists");
        }

        if (assessmentTypeRepository.existsByName(request.getName())) {
            ctx.add("name", "Assessment type name already exists");
        }
    }

    @Override
    protected void beforeUpdate(AssessmentType entity, AssessmentTypeRequest request, ValidationContext ctx) {

        if (request.getCode() != null
                && !request.getCode().equals(entity.getCode())
                && assessmentTypeRepository.existsByCodeAndIdNot(request.getCode(), entity.getId())) {

            ctx.add("code", "Assessment type code already exists");
        }

        if (request.getName() != null
                && !request.getName().equals(entity.getName())
                && assessmentTypeRepository.existsByNameAndIdNot(request.getName(), entity.getId())) {

            ctx.add("name", "Assessment type name already exists");
        }
    }
}
