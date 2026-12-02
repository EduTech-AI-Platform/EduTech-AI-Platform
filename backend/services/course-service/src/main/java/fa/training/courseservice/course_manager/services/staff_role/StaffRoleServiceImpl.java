package fa.training.courseservice.course_manager.services.staff_role;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.base.BaseMultiCrudServiceImpl;
import fa.training.courseservice.course_manager.dtos.requests.StaffRoleRequest;
import fa.training.courseservice.course_manager.dtos.responses.StaffRoleDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.StaffRoleSummaryResponse;
import fa.training.courseservice.course_manager.entites.StaffRole;
import fa.training.courseservice.course_manager.mapper.StaffRoleMapper;
import fa.training.courseservice.course_manager.repositories.StaffRoleRepository;
import fa.training.courseservice.course_manager.utils.StaffRoleFilter;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class StaffRoleServiceImpl
        extends BaseMultiCrudServiceImpl<StaffRole, Long, StaffRoleRequest, StaffRoleSummaryResponse, StaffRoleDetailResponse, StaffRoleFilter>
        implements StaffRoleService {

    StaffRoleMapper staffRoleMapper;
    StaffRoleRepository staffRoleRepository;

    @Override
    protected BaseCrudRepository<StaffRole, Long> getRepository() {
        return staffRoleRepository;
    }

    @Override
    protected BaseMultiCrudMapper<StaffRole, StaffRoleRequest, StaffRoleSummaryResponse, StaffRoleDetailResponse> getMapper() {
        return staffRoleMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"code", "name"};
    }

    @Override
    protected void beforeCreate(StaffRole entity, StaffRoleRequest request, ValidationContext ctx) {
        if (staffRoleRepository.existsByCode(request.getCode())) {
            ctx.add("code", "Staff role code already exists");
        }
        if (staffRoleRepository.existsByName(request.getName())) {
            ctx.add("name", "Staff role name already exists");
        }
    }

    @Override
    protected void beforeUpdate(StaffRole entity, StaffRoleRequest request, ValidationContext ctx) {
        if (request.getCode() != null
                && !request.getCode().equals(entity.getCode())
                && staffRoleRepository.existsByCodeAndIdNot(request.getCode(), entity.getId())) {
            ctx.add("code", "Staff role code already exists");
        }
        if (request.getName() != null
                && !request.getName().equals(entity.getName())
                && staffRoleRepository.existsByNameAndIdNot(request.getName(), entity.getId())) {
            ctx.add("name", "Staff role name already exists");
        }
    }
}
