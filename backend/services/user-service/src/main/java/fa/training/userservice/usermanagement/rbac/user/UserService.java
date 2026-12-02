package fa.training.userservice.usermanagement.rbac.user;

import fa.training.userservice.base.crud.service.BaseCrudService;

public interface UserService
        extends BaseCrudService<Long, UserDTO, UserFilter> {

    boolean emailExists(String email);

    boolean userCodeExists(String userCode);

    void unlockUser(Long userId);

    void resendInvitation(Long userId);
}
