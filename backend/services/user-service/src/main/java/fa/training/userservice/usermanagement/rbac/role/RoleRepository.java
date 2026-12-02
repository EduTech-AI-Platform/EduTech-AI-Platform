package fa.training.userservice.usermanagement.rbac.role;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

@Repository
public interface RoleRepository extends BaseCrudRepository<Role, Long> {

    Optional<Role> findByName(String name);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Role r where r.name = :name")
    Optional<Role> lockByName(@Param("name") String name);

    Optional<Role> findByNameIgnoreCase(String name);

    Long countByIsActive(Boolean isActive);

    Long countByIdIn(Iterable<Long> ids);
}
