package fa.training.courseservice.course_manager.services.technicalgroup;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.base.BaseMultiCrudServiceImpl;
import fa.training.courseservice.course_manager.dtos.requests.TechnicalGroupRequest;
import fa.training.courseservice.course_manager.dtos.responses.TechnicalGroupDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TechnicalGroupSummaryResponse;
import fa.training.courseservice.course_manager.entites.TechnicalGroup;
import fa.training.courseservice.course_manager.mapper.TechnicalGroupMapper;
import fa.training.courseservice.course_manager.repositories.TechnicalGroupRepository;
import fa.training.courseservice.course_manager.utils.TechnicalGroupFilter;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TechnicalGroupServiceImpl extends BaseMultiCrudServiceImpl<TechnicalGroup, Long, TechnicalGroupRequest, TechnicalGroupSummaryResponse, TechnicalGroupDetailResponse, TechnicalGroupFilter> implements TechnicalGroupService {

    TechnicalGroupMapper technicalGroupMapper;
    TechnicalGroupRepository technicalGroupRepository;

    @Override
    protected BaseCrudRepository<TechnicalGroup, Long> getRepository() {
        return technicalGroupRepository;
    }

    @Override
    protected BaseMultiCrudMapper<TechnicalGroup, TechnicalGroupRequest, TechnicalGroupSummaryResponse, TechnicalGroupDetailResponse> getMapper() {
        return technicalGroupMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"code", "name"};
    }

    @Override
    protected void beforeCreate(TechnicalGroup technicalGroup, TechnicalGroupRequest request, ValidationContext ctx) {
        if (technicalGroupRepository.existsByCode(request.getCode())) {
            ctx.add("code", "Technical group code already exists");
        }
        if (technicalGroupRepository.existsByName(request.getName())) {
            ctx.add("name", "Technical group name already exists");
        }
    }

    @Override
    protected void beforeUpdate(TechnicalGroup technicalGroup, TechnicalGroupRequest request, ValidationContext ctx) {
        if (request.getCode() != null &&
                !request.getCode().equals(technicalGroup.getCode()) &&
                technicalGroupRepository.existsByCode(request.getCode())) {
            ctx.add("code", "Technical group code already exists");
        }

        if (request.getName() != null &&
                !request.getName().equals(technicalGroup.getName()) &&
                technicalGroupRepository.existsByName(request.getName())) {
            ctx.add("name", "Technical group name already exists");
        }
    }
}
