package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.base.BaseMultiCrudDataIoController;
import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.StaffRoleRequest;
import fa.training.courseservice.course_manager.dtos.responses.StaffRoleDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.StaffRoleSummaryResponse;
import fa.training.courseservice.course_manager.entites.StaffRole;
import fa.training.courseservice.course_manager.repositories.StaffRoleRepository;
import fa.training.courseservice.course_manager.services.staff_role.StaffRoleService;
import fa.training.courseservice.course_manager.utils.StaffRoleFilter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/staff-roles")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Staff Role", description = "APIs for managing staff roles")
public class StaffRoleController
        extends BaseMultiCrudDataIoController<
                StaffRole,
                Long,
                StaffRoleRequest,
                StaffRoleSummaryResponse,
                StaffRoleDetailResponse,
                StaffRoleFilter> {
    StaffRoleService staffRoleService;
    StaffRoleRepository staffRoleRepository;

    @Override
    protected BaseCrudRepository<StaffRole, Long> getRepository() {
        return staffRoleRepository;
    }

    @Override
    protected Class<StaffRole> getEntityClass() {
        return StaffRole.class;
    }

    @Override
    protected BaseMultiCrudService<Long, StaffRoleRequest, StaffRoleSummaryResponse, StaffRoleDetailResponse, StaffRoleFilter> getService() {
        return staffRoleService;
    }
}
