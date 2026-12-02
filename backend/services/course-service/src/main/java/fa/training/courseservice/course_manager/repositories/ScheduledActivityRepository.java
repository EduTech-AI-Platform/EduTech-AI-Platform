package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.ScheduledActivity;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

@Repository
public interface ScheduledActivityRepository extends BaseCrudRepository<ScheduledActivity, Long> {

    List<ScheduledActivity> findByCalendarDayIdAndIsActiveTrueOrderByOrderNoAsc(Long calendarDayId);

    @Query("SELECT sa FROM ScheduledActivity sa " +
           "JOIN sa.calendarDay cd " +
           "JOIN cd.calendarBlock cb " +
           "JOIN cb.calendarVersion cv " +
           "WHERE cv.status = fa.training.courseservice.course_manager.enums.CalendarStatus.ACTIVE " +
           "AND sa.isActive = true AND cd.isActive = true AND cb.isActive = true AND cv.isActive = true AND cv.trainingClass.isActive = true " +
           "AND cv.trainingClass.id <> :excludeClassId " +
           "AND sa.picId = :picUserId " +
           "AND cd.date = :learningDate")
    List<ScheduledActivity> findActiveConflictsForPic(
            @Param("excludeClassId") Long excludeClassId,
            @Param("picUserId") Long picUserId,
            @Param("learningDate") LocalDate learningDate);

    @Query("SELECT sa FROM ScheduledActivity sa " +
           "JOIN FETCH sa.calendarDay cd " +
           "JOIN FETCH cd.calendarBlock cb " +
           "JOIN FETCH cb.calendarVersion cv " +
           "JOIN FETCH cv.trainingClass tc " +
           "LEFT JOIN FETCH sa.slotSection ss " +
           "LEFT JOIN FETCH sa.trainingRoom tr " +
           "WHERE cv.status = fa.training.courseservice.course_manager.enums.CalendarStatus.ACTIVE " +
           "AND sa.isActive = true AND cd.isActive = true AND cb.isActive = true AND cv.isActive = true AND tc.isActive = true " +
           "AND tc.id <> :excludeClassId " +
           "AND LOWER(sa.venue) = LOWER(:venue) " +
           "AND cd.date = :learningDate")
    List<ScheduledActivity> findActiveConflictsForVenue(
            @Param("excludeClassId") Long excludeClassId,
            @Param("venue") String venue,
            @Param("learningDate") LocalDate learningDate);

    @Query("SELECT sa FROM ScheduledActivity sa " +
           "JOIN FETCH sa.calendarDay cd " +
           "JOIN FETCH cd.calendarBlock cb " +
           "JOIN FETCH cb.calendarVersion cv " +
           "JOIN FETCH cv.trainingClass tc " +
           "LEFT JOIN FETCH sa.slotSection ss " +
           "LEFT JOIN FETCH sa.trainingRoom tr " +
           "WHERE cv.status = fa.training.courseservice.course_manager.enums.CalendarStatus.ACTIVE " +
           "AND sa.isActive = true AND cd.isActive = true AND cb.isActive = true AND cv.isActive = true AND tc.isActive = true " +
           "AND tc.id <> :excludeClassId " +
           "AND sa.trainingRoom.id = :roomId " +
           "AND cd.date = :learningDate")
    List<ScheduledActivity> findActiveConflictsForRoomId(
            @Param("excludeClassId") Long excludeClassId,
            @Param("roomId") Long roomId,
            @Param("learningDate") LocalDate learningDate);

    @Query("SELECT sa FROM ScheduledActivity sa " +
           "JOIN FETCH sa.calendarDay cd " +
           "JOIN FETCH cd.calendarBlock cb " +
           "JOIN FETCH cb.calendarVersion cv " +
           "JOIN FETCH cv.trainingClass tc " +
           "LEFT JOIN FETCH sa.slotSection ss " +
           "LEFT JOIN FETCH sa.trainingRoom tr " +
           "WHERE cv.status = fa.training.courseservice.course_manager.enums.CalendarStatus.ACTIVE " +
           "AND sa.isActive = true AND cd.isActive = true AND cb.isActive = true AND cv.isActive = true AND tc.isActive = true " +
           "AND tc.id <> :excludeClassId " +
           "AND (sa.trainingRoom IS NOT NULL OR sa.venue IS NOT NULL)")
    List<ScheduledActivity> findActiveOccupiedRooms(@Param("excludeClassId") Long excludeClassId);

    @EntityGraph(attributePaths = {"calendarDay.calendarBlock.calendarVersion.trainingClass", "pic", "trainingFormat"})
    @Query("""
            select a from ScheduledActivity a
            where a.calendarDay.calendarBlock.calendarVersion.id in :versionIds and a.isActive = true
              and a.calendarDay.date between :from and :to
            """)
    List<ScheduledActivity> findCalendarActivities(@Param("versionIds") Collection<Long> versionIds,
                                                  @Param("from") LocalDate from, @Param("to") LocalDate to);

    @EntityGraph(attributePaths = {"calendarDay.calendarBlock.calendarVersion.trainingClass", "pic", "trainingFormat"})
    @Query("""
            select a from ScheduledActivity a
            where a.calendarDay.calendarBlock.calendarVersion.id in :versionIds and a.isActive = true
              and a.calendarDay.date >= :from
            """)
    List<ScheduledActivity> findUpcomingCalendarActivities(@Param("versionIds") Collection<Long> versionIds,
                                                          @Param("from") LocalDate from);
}
