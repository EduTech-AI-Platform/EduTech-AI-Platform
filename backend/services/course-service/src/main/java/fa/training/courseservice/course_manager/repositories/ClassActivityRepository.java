package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.ClassActivity;
import fa.training.courseservice.course_manager.enums.ClassActivityType;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.*;
import java.util.*;

public interface ClassActivityRepository extends BaseCrudRepository<ClassActivity, Long> {
    @Override @EntityGraph(attributePaths = {"actor", "trainingClass"})
    Page<ClassActivity> findAll(Specification<ClassActivity> spec, Pageable pageable);

    @EntityGraph(attributePaths = {"actor", "trainingClass"})
    Optional<ClassActivity> findByIdAndType(Long id, ClassActivityType type);

    @Override @EntityGraph(attributePaths = {"actor", "trainingClass"})
    Optional<ClassActivity> findById(Long id);

    @Override @EntityGraph(attributePaths = {"actor", "trainingClass"})
    List<ClassActivity> findAll(Specification<ClassActivity> spec, Sort sort);
}
