package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.TechnicalGroup;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface TechnicalGroupRepository extends BaseCrudRepository<TechnicalGroup, Long> {

    boolean existsByCode(String code);

    boolean existsByName(String name);

    Optional<TechnicalGroup> findByCode(String code);
}
