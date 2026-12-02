package fa.training.userservice.system.menu.module_groups;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ModuleGroupRepository
        extends BaseCrudRepository<ModuleGroup, Long> {

    boolean existsByNameIgnoreCase(String name);

    Optional<ModuleGroup> findByName(String name);
}