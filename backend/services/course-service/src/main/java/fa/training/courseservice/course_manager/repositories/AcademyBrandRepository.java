package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.AcademyBrand;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface AcademyBrandRepository extends BaseCrudRepository<AcademyBrand, Long> {
    boolean existsByCode(String code);
    boolean existsByName(String name);
    boolean existsByCodeAndIdNot(String code, Long id);
    boolean existsByNameAndIdNot(String name, Long id);
    Optional<AcademyBrand> findByCode(String code);
}
