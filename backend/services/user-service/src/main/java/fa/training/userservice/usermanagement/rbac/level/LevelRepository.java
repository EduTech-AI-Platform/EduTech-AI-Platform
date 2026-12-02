package fa.training.userservice.usermanagement.rbac.level;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface LevelRepository extends BaseCrudRepository<Level, Long> {
    boolean existsByCodeIgnoreCase(String code);
    boolean existsByCodeIgnoreCaseAndIdNot(String code, Long id);
    java.util.Optional<Level> findByCodeIgnoreCase(String code);
}
