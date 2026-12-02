package fa.training.userservice.usermanagement.rbac.permission;

import fa.training.userservice.base.crud.service.BaseCrudService;

import java.util.Map;

public interface PermissionService
        extends BaseCrudService<Long, PermissionDTO, PermissionFilter> {

    Map<String, Object> getMatrixPage(int page, int size, String search);
}
