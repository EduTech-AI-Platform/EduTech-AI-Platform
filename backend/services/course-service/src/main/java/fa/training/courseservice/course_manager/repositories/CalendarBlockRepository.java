package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.CalendarBlock;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.stereotype.Repository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

@Repository
public interface CalendarBlockRepository extends BaseCrudRepository<CalendarBlock, Long> {

    List<CalendarBlock> findByCalendarVersionIdOrderBySequenceNoAsc(Long calendarVersionId);

    @EntityGraph(attributePaths = "trainerIds")
    List<CalendarBlock> findDistinctByIdIn(Collection<Long> blockIds);
    @Query("""
            select distinct b.id from CalendarBlock b
            join b.trainerIds trainerId
            where b.id in :blockIds and b.isActive = true
              and trainerId = :userId
            """)
    List<Long> findAssignedBlockIds(@Param("blockIds") Collection<Long> blockIds, @Param("userId") Long userId);

}
