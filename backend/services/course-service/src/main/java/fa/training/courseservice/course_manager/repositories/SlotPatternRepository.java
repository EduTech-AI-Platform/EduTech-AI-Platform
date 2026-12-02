package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.SlotPattern;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SlotPatternRepository extends BaseCrudRepository<SlotPattern, Long> {

    Optional<SlotPattern> findByCode(String code);

    boolean existsByCode(String code);
    boolean existsByCodeAndIdNot(String code, Long id);

    List<SlotPattern> findByAcademyBrandIdAndIsActiveTrue(Long academyBrandId);

    List<SlotPattern> findByDepartmentIdAndIsActiveTrue(Long departmentId);

    List<SlotPattern> findByAcademyBrandIsNullAndDepartmentIdIsNullAndIsActiveTrue();
}
