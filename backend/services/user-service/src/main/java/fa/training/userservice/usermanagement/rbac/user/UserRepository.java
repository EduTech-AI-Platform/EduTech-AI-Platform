package fa.training.userservice.usermanagement.rbac.user;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import fa.training.userservice.system.dashboard.UserStatusStatDTO;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends BaseCrudRepository<User, Long> {

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.id = :id")
    Optional<User> lockForSessionChange(@Param("id") Long id);

    Optional<User> findByEmail(String email);

    /**
     * Loads everything request authentication reads (types, roles, permissions, scope departments)
     * in one query; it runs on every authenticated request.
     */
    @Query("select distinct u from User u"
            + " left join fetch u.userTypes"
            + " left join fetch u.roleAssignments ra"
            + " left join fetch ra.role r"
            + " left join fetch r.permissions"
            + " left join fetch ra.department"
            + " where u.email = :email")
    Optional<User> findForAuthenticationByEmail(@Param("email") String email);

    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmail(String email);

    boolean existsByEmailIgnoreCase(String email);

    Optional<User> findByUserCode(String userCode);

    Optional<User> findByUserCodeIgnoreCase(String userCode);

    boolean existsByUserCode(String userCode);

    boolean existsByUserCodeIgnoreCase(String userCode);

    boolean existsByLevelId(Long levelId);

    Long countByIsActive(Boolean isActive);

    Long countByDepartment_IdAndUserType(Long departmentId, UserType userType);

    @Query("SELECT new fa.training.userservice.system.dashboard.UserRoleStatDTO(r.name, COUNT(DISTINCT ra.user.id)) " +
            "FROM Role r LEFT JOIN UserRoleAssignment ra ON ra.role = r " +
            "GROUP BY r.name")
    java.util.List<fa.training.userservice.system.dashboard.UserRoleStatDTO> countUsersByRole();

    @Query("SELECT new fa.training.userservice.system.dashboard.UserStatusStatDTO(" +
            "CASE WHEN u.isActive = true THEN 'ACTIVE' ELSE 'INACTIVE' END, COUNT(u)) " +
            "FROM User u " +
            "GROUP BY u.isActive")
    List<UserStatusStatDTO> countUsersByStatus();

    @Query("SELECT EXTRACT(MONTH FROM t.createdAt) AS monthNum, COUNT(t.id) " +
            "FROM Trainee t WHERE t.createdAt IS NOT NULL GROUP BY EXTRACT(MONTH FROM t.createdAt)")
    List<Object[]> countTraineesByMonth();

    @Query("SELECT EXTRACT(MONTH FROM i.createdAt) AS monthNum, COUNT(i.id) " +
            "FROM Instructor i WHERE i.createdAt IS NOT NULL GROUP BY EXTRACT(MONTH FROM i.createdAt)")
    List<Object[]> countInstructorsByMonth();
}
