package fa.training.userservice.usermanagement.rbac.skill;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SkillRepository extends BaseCrudRepository<Skill, Long> {

    Optional<Skill> findByCode(String code);

    Optional<Skill> findByName(String name);

    List<Skill> findByCategory_Name(String categoryName);

    List<Skill> findByCategoryId(Long categoryId);

    List<Skill> findByIsActiveTrue();

    Long countByIdIn(Iterable<Long> ids);

    boolean existsByCode(String code);

    boolean existsByName(String name);
}