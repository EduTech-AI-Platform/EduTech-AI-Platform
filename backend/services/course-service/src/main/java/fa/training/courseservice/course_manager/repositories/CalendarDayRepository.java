package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.CalendarDay;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CalendarDayRepository extends BaseCrudRepository<CalendarDay, Long> {

    List<CalendarDay> findByCalendarBlockIdOrderByDayNoAsc(Long calendarBlockId);
}
