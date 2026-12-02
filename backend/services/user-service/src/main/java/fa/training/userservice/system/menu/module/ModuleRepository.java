package fa.training.userservice.system.menu.module;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ModuleRepository extends BaseCrudRepository<Module, Long> {

    boolean existsByModuleGroupIdAndTitle(Long moduleGroupId, String title);

    boolean existsByUrl(String url);

    Optional<Module> findByUrl(String url);

    boolean existsByUrlAndIdNot(String url, Long id);

    List<Module> findByIsActive(Boolean isActive);
}

