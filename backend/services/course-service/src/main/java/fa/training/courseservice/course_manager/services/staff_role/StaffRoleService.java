package fa.training.courseservice.course_manager.services.staff_role;

import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.StaffRoleRequest;
import fa.training.courseservice.course_manager.dtos.responses.StaffRoleDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.StaffRoleSummaryResponse;
import fa.training.courseservice.course_manager.utils.StaffRoleFilter;

public interface StaffRoleService extends BaseMultiCrudService<
        Long,
        StaffRoleRequest,
        StaffRoleSummaryResponse,
        StaffRoleDetailResponse,
        StaffRoleFilter> {
}
