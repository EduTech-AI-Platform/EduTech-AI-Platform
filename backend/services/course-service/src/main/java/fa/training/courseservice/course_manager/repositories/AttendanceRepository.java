package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.dtos.AttendanceDtos;
import fa.training.courseservice.course_manager.entites.Attendance;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface AttendanceRepository extends BaseCrudRepository<Attendance, Long> {

    @Query("SELECT a FROM Attendance a JOIN FETCH a.enrollment e WHERE e.trainingClass.id = :classId")
    List<Attendance> findAllByClassId(@Param("classId") Long classId);

    List<Attendance> findByEnrollmentId(Long enrollmentId);

    List<Attendance> findByEnrollmentTraineeIdAndIsActiveTrue(Long traineeId);

    Optional<Attendance> findByEnrollmentIdAndAttendanceDateAndSectionNo(
            Long enrollmentId, LocalDate attendanceDate, Integer sectionNo);

    @Query("""
        SELECT new fa.training.courseservice.course_manager.dtos.AttendanceDtos$Slot(
            d.date,
            COALESCE(s.sectionNo, b.startSectionNo, 1),
            MIN(a.fromTime),
            MAX(a.toTime)
        )
        FROM ScheduledActivity a
        JOIN a.calendarDay d
        JOIN d.calendarBlock b
        LEFT JOIN a.slotSection s
        WHERE b.calendarVersion.id = :versionId
          AND d.isOffDay = false
          AND d.date IS NOT NULL
          AND a.isActive = true
          AND d.isActive = true
          AND b.isActive = true
        GROUP BY d.date, COALESCE(s.sectionNo, b.startSectionNo, 1)
        ORDER BY d.date ASC, COALESCE(s.sectionNo, b.startSectionNo, 1) ASC
    """)
    List<AttendanceDtos.Slot> findLearningSlots(@Param("versionId") Long versionId);
}
