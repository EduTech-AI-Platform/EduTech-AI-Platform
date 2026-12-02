package fa.training.userservice.usermanagement.department;

import fa.training.userservice.base.crud.service.BaseCrudService;

import java.util.List;

public interface DepartmentService
        extends BaseCrudService<Long, DepartmentDTO, DepartmentFilter> {

    List<DepartmentTreeDTO> getTree();
}
