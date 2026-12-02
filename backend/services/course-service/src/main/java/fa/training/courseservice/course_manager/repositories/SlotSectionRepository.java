package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.SlotSection;
import org.springframework.stereotype.Repository;

import java.time.DayOfWeek;
import java.util.List;
import java.util.Optional;

@Repository
public interface SlotSectionRepository extends BaseCrudRepository<SlotSection, Long> {

    List<SlotSection> findBySlotPatternIdAndIsActiveTrueAndSlotPatternIsActiveTrueOrderByDayOfWeekAscSectionNoAsc(Long slotPatternId);

    Optional<SlotSection> findBySlotPatternIdAndDayOfWeekAndSectionNo(
            Long slotPatternId, DayOfWeek dayOfWeek, Integer sectionNo);

    List<SlotSection> findBySlotPatternIdAndDayOfWeekAndIsActiveTrueAndSlotPatternIsActiveTrue(Long slotPatternId, DayOfWeek dayOfWeek);
}
