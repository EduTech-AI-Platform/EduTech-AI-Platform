package fa.training.userservice.usermanagement.rbac.category;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SkillCategoryRepository extends BaseCrudRepository<SkillCategory, Long> {

    Optional<SkillCategory> findByName(String name);

    boolean existsByName(String name);

    boolean existsByNameAndIdNot(String name, Long id);

    List<SkillCategory> findByIsActive(Boolean isActive);
}

