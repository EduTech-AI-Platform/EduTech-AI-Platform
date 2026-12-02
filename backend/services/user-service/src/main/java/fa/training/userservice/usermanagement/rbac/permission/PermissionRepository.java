package fa.training.userservice.usermanagement.rbac.permission;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface PermissionRepository extends BaseCrudRepository<Permission, Long> {

    Optional<Permission> findByName(String name);

    Optional<Permission> findByCode(String code);

    List<Permission> findByAction(String action);

    Long countByIdIn(Iterable<Long> ids);

    boolean existsByName(String name);

    boolean existsByCode(String code);

    List<Permission> findByResourceInAndIsActiveTrueOrderByResourceAscActionAsc(Collection<String> resources);
}
