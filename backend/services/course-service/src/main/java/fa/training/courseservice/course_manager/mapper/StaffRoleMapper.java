package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.base.crud.mapper.BaseMapperConfig;
import fa.training.courseservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.dtos.requests.StaffRoleRequest;
import fa.training.courseservice.course_manager.dtos.responses.StaffRoleDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.StaffRoleSummaryResponse;
import fa.training.courseservice.course_manager.entites.StaffRole;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface StaffRoleMapper extends BaseMultiCrudMapper<
        StaffRole,
        StaffRoleRequest,
        StaffRoleSummaryResponse,
        StaffRoleDetailResponse> {

    @Override
    @IgnoreAuditFields
    StaffRole toEntity(StaffRoleRequest dto);
}
