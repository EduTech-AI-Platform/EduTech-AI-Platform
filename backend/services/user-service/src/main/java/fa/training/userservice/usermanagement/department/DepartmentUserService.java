package fa.training.userservice.usermanagement.department;

import fa.training.userservice.usermanagement.rbac.user.UserDTO;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface DepartmentUserService {

    /**
     * @param includeSubDepartments when true, also returns members of every descendant department
     *                              (each user once)
     */
    Page<UserDTO> getDepartmentUsers(Long departmentId, String search, boolean includeSubDepartments, Pageable pageable);

    Page<UserDTO> getAvailableUsers(Long departmentId, String search, Pageable pageable);

    void addUsersToDepartment(Long departmentId, List<Long> userIds);

    void removeUserFromDepartment(Long departmentId, Long userId);

    void removeUsersFromDepartment(Long departmentId, List<Long> userIds);
}
