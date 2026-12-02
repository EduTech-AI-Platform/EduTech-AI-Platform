package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.base.BaseMultiCrudDataIoController;
import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.TechnicalGroupRequest;
import fa.training.courseservice.course_manager.dtos.responses.TechnicalGroupDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TechnicalGroupSummaryResponse;
import fa.training.courseservice.course_manager.entites.TechnicalGroup;
import fa.training.courseservice.course_manager.repositories.TechnicalGroupRepository;
import fa.training.courseservice.course_manager.services.technicalgroup.TechnicalGroupService;
import fa.training.courseservice.course_manager.utils.TechnicalGroupFilter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/technical-groups")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Technical Group", description = "APIs for managing technical groups")
public class TechnicalGroupController extends BaseMultiCrudDataIoController<
        TechnicalGroup,
        Long,
        TechnicalGroupRequest,
        TechnicalGroupSummaryResponse,
        TechnicalGroupDetailResponse,
        TechnicalGroupFilter> {

    TechnicalGroupService technicalGroupService;
    TechnicalGroupRepository technicalGroupRepository;

    @Override
    protected BaseMultiCrudService<Long, TechnicalGroupRequest, TechnicalGroupSummaryResponse, TechnicalGroupDetailResponse, TechnicalGroupFilter> getService() {
        return technicalGroupService;
    }

    @Override
    protected BaseCrudRepository<TechnicalGroup, Long> getRepository() {
        return technicalGroupRepository;
    }

    @Override
    protected Class<TechnicalGroup> getEntityClass() {
        return TechnicalGroup.class;
    }
}
