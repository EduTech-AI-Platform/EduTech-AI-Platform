package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.CalendarActivationHistory;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CalendarActivationHistoryRepository extends BaseCrudRepository<CalendarActivationHistory, Long> {

    List<CalendarActivationHistory> findByTrainingClassIdOrderByActivatedAtDesc(Long trainingClassId);
}
