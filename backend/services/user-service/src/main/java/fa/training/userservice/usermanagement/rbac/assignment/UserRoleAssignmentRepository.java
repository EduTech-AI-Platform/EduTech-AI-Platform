package fa.training.userservice.usermanagement.rbac.assignment;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import org.springframework.data.jpa.repository.Query;

@Repository
public interface UserRoleAssignmentRepository extends BaseCrudRepository<UserRoleAssignment, Long> {
    List<UserRoleAssignment> findByUserId(Long userId);
    boolean existsByRoleId(Long roleId);

    @Query("""
        select count(distinct a.user.id) from UserRoleAssignment a
        where a.isActive = true and a.scopeType = fa.training.userservice.usermanagement.rbac.assignment.ScopeType.GLOBAL
          and a.role.name = 'ADMIN' and a.role.isActive = true
          and a.user.isActive = true and a.user.status = fa.training.userservice.usermanagement.rbac.user.UserStatus.ACTIVE
        """)
    long countActiveGlobalAdmins();
}