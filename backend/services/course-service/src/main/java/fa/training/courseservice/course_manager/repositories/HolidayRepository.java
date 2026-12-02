package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.Holiday;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface HolidayRepository extends BaseCrudRepository<Holiday, Long> {

    Optional<Holiday> findByDateAndAcademyBrandId(LocalDate date, Long academyBrandId);

    Optional<Holiday> findByDateAndAcademyBrandIsNull(LocalDate date);

    List<Holiday> findByAcademyBrandIdAndDateBetweenAndIsActiveTrue(Long academyBrandId, LocalDate from, LocalDate to);

    List<Holiday> findByAcademyBrandIsNullAndDateBetweenAndIsActiveTrue(LocalDate from, LocalDate to);
}
