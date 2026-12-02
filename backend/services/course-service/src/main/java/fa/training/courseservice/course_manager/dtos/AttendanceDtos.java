package fa.training.courseservice.course_manager.dtos;

import fa.training.courseservice.course_manager.enums.AttendanceStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public final class AttendanceDtos {

    private AttendanceDtos() {}

    public record Slot(
            LocalDate date,
            Integer sectionNo,
            LocalTime fromTime,
            LocalTime toTime
    ) {}

    public record Cell(
            LocalDate date,
            Integer sectionNo,
            AttendanceStatus status,
            String note,
            boolean applicable
    ) {}

    public record Row(
            Long enrollmentId,
            String traineeCode,
            String traineeName,
            String enrollmentStatus,
            List<Cell> cells
    ) {}

    public record ClassAttendanceResponse(
            Long classId,
            String classCode,
            String calendarVersion,
            List<Slot> slots,
            List<Row> rows
    ) {}

    public record UpdateItem(
            @NotNull Long enrollmentId,
            @NotNull LocalDate date,
            @NotNull Integer sectionNo,
            AttendanceStatus status,
            @Size(max = 500) String note
    ) {}

    public record MyClassOption(
            Long classId,
            String classCode,
            String className,
            String status
    ) {}

    public record MyAttendanceSummary(
            int totalSlots,
            int applicableSlots,
            int presentCount,
            int absentCount,
            int lateCount,
            int leaveCount,
            int unrecordedCount,
            double attendanceRate
    ) {}

    public record MySessionAttendance(
            LocalDate date,
            Integer sectionNo,
            LocalTime fromTime,
            LocalTime toTime,
            AttendanceStatus status,
            String note,
            boolean applicable
    ) {}

    public record MyAttendanceResponse(
            Long classId,
            String classCode,
            String className,
            String calendarVersion,
            List<MyClassOption> availableClasses,
            MyAttendanceSummary summary,
            List<MySessionAttendance> sessions
    ) {}
}
