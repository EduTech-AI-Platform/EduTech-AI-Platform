package fa.training.courseservice.course_manager.services.attendance;

import fa.training.courseservice.course_manager.dtos.AttendanceDtos.*;
import fa.training.courseservice.course_manager.entites.Attendance;
import fa.training.courseservice.course_manager.entites.CalendarVersion;
import fa.training.courseservice.course_manager.entites.Enrollment;
import fa.training.courseservice.course_manager.entites.TrainingClass;
import fa.training.courseservice.course_manager.services.class_activity.ClassActivityService;
import fa.training.courseservice.course_manager.enums.ClassActivityAction;
import fa.training.courseservice.course_manager.enums.AttendanceStatus;
import fa.training.courseservice.course_manager.enums.CalendarStatus;
import fa.training.courseservice.course_manager.repositories.AttendanceRepository;
import fa.training.courseservice.course_manager.repositories.CalendarVersionRepository;
import fa.training.courseservice.course_manager.repositories.EnrollmentRepository;
import fa.training.courseservice.course_manager.repositories.TrainingClassRepository;
import fa.training.courseservice.exception.BadRequestException;
import fa.training.courseservice.exception.ResourceNotFoundException;
import fa.training.courseservice.usermanagement.integration.UserDirectoryClient;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AttendanceService {

    TrainingClassRepository trainingClassRepository;
    CalendarVersionRepository calendarVersionRepository;
    EnrollmentRepository enrollmentRepository;
    AttendanceRepository attendanceRepository;
    UserDirectoryClient userDirectoryClient;
    ClassActivityService classActivityService;
    @lombok.experimental.NonFinal
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    fa.training.courseservice.course_manager.events.CourseDomainEventPublisher eventPublisher;

    @Transactional(readOnly = true)
    public MyAttendanceResponse getMyAttendance(Long userId, Long classId) {
        if (userId == null) {
            throw new BadRequestException("User ID must not be null");
        }

        // 1. Verify trainee profile
        Optional<UserDirectoryClient.TraineeSummary> traineeOpt = userDirectoryClient.findTraineeByUserId(userId)
                .filter(t -> Boolean.TRUE.equals(t.isActive()));
        if (traineeOpt.isEmpty()) {
            if (classId != null) {
                throw new ResourceNotFoundException("You are not enrolled in class with id: " + classId);
            }
            return new MyAttendanceResponse(null, null, null, null, List.of(), null, List.of());
        }
        Long traineeId = traineeOpt.get().id();

        // 2. Fetch trainee's enrollments across active classes
        List<Enrollment> enrollments = enrollmentRepository
                .findByTraineeIdAndIsActiveTrueAndTrainingClassIsActiveTrueOrderByEnrolledDateDesc(traineeId);

        if (enrollments.isEmpty()) {
            if (classId != null) {
                throw new ResourceNotFoundException("You are not enrolled in class with id: " + classId);
            }
            return new MyAttendanceResponse(null, null, null, null, List.of(), null, List.of());
        }

        List<MyClassOption> classOptions = enrollments.stream()
                .map(e -> new MyClassOption(
                        e.getTrainingClass().getId(),
                        e.getTrainingClass().getCode(),
                        e.getTrainingClass().getName(),
                        e.getTrainingClass().getStatus() != null ? e.getTrainingClass().getStatus().name() : "UNKNOWN"
                ))
                .toList();

        // 3. Determine selected enrollment
        Enrollment selectedEnrollment;
        if (classId != null) {
            selectedEnrollment = enrollments.stream()
                    .filter(e -> e.getTrainingClass().getId().equals(classId))
                    .findFirst()
                    .orElseThrow(() -> new ResourceNotFoundException("You are not enrolled in class with id: " + classId));
        } else {
            selectedEnrollment = enrollments.get(0);
        }

        TrainingClass tc = selectedEnrollment.getTrainingClass();

        // 4. Find active calendar version
        Optional<CalendarVersion> activeVersionOpt = calendarVersionRepository
                .findFirstByTrainingClassIdAndStatus(tc.getId(), CalendarStatus.ACTIVE)
                .filter(e -> Boolean.TRUE.equals(e.getIsActive()));

        if (activeVersionOpt.isEmpty()) {
            MyAttendanceSummary emptySummary = new MyAttendanceSummary(0, 0, 0, 0, 0, 0, 0, 100.0);
            return new MyAttendanceResponse(
                    tc.getId(),
                    tc.getCode(),
                    tc.getName(),
                    "No active calendar",
                    classOptions,
                    emptySummary,
                    List.of()
            );
        }

        CalendarVersion activeVersion = activeVersionOpt.get();
        List<Slot> slots = attendanceRepository.findLearningSlots(activeVersion.getId());

        // 5. Fetch attendance records for this enrollment
        List<Attendance> attendances = attendanceRepository.findByEnrollmentId(selectedEnrollment.getId());
        Map<String, Attendance> attendanceMap = attendances.stream()
                .filter(a -> Boolean.TRUE.equals(a.getIsActive()))
                .collect(Collectors.toMap(
                        a -> a.getAttendanceDate() + "_" + a.getSectionNo(),
                        a -> a,
                        (existing, replacement) -> existing
                ));

        int totalSlots = slots.size();
        int applicableSlots = 0;
        int presentCount = 0;
        int absentCount = 0;
        int lateCount = 0;
        int leaveCount = 0;
        int unrecordedCount = 0;

        List<MySessionAttendance> sessionAttendances = new ArrayList<>();

        for (Slot slot : slots) {
            boolean applicable = isApplicable(slot.date(), selectedEnrollment.getEnrolledDate(), selectedEnrollment.getEndedDate());
            Attendance att = attendanceMap.get(slot.date() + "_" + slot.sectionNo());
            AttendanceStatus status = (att != null) ? att.getStatus() : null;
            String note = (att != null) ? att.getNote() : null;

            if (applicable) {
                applicableSlots++;
                if (status == AttendanceStatus.PRESENT) {
                    presentCount++;
                } else if (status == AttendanceStatus.ABSENT) {
                    absentCount++;
                } else if (status == AttendanceStatus.LATE) {
                    lateCount++;
                } else if (status == AttendanceStatus.LEAVE) {
                    leaveCount++;
                } else {
                    unrecordedCount++;
                }
            }

            sessionAttendances.add(new MySessionAttendance(
                    slot.date(),
                    slot.sectionNo(),
                    slot.fromTime(),
                    slot.toTime(),
                    status,
                    note,
                    applicable
            ));
        }

        double attendanceRate = applicableSlots == 0 ? 100.0
                : Math.round(((double) (presentCount + lateCount) / applicableSlots) * 1000.0) / 10.0;

        MyAttendanceSummary summary = new MyAttendanceSummary(
                totalSlots,
                applicableSlots,
                presentCount,
                absentCount,
                lateCount,
                leaveCount,
                unrecordedCount,
                attendanceRate
        );

        return new MyAttendanceResponse(
                tc.getId(),
                tc.getCode(),
                tc.getName(),
                activeVersion.getVersion(),
                classOptions,
                summary,
                sessionAttendances
        );
    }

    @Transactional(readOnly = true)
    public ClassAttendanceResponse getClassAttendance(Long classId) {
        TrainingClass trainingClass = trainingClassRepository.findById(classId).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("TrainingClass", "id", classId));

        CalendarVersion activeVersion = calendarVersionRepository
                .findFirstByTrainingClassIdAndStatus(classId, CalendarStatus.ACTIVE)
                .filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new BadRequestException("Class has no ACTIVE calendar. Please activate the calendar first."));

        List<Slot> slots = attendanceRepository.findLearningSlots(activeVersion.getId());

        List<Attendance> attendances = attendanceRepository.findAllByClassId(classId);
        Map<String, Attendance> attendanceMap = attendances.stream()
                .filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .collect(Collectors.toMap(
                        a -> buildKey(a.getEnrollment().getId(), a.getAttendanceDate(), a.getSectionNo()),
                        a -> a,
                        (existing, replacement) -> existing
                ));

        List<Enrollment> enrollments = enrollmentRepository.findWithTraineeByClassId(classId);
        enrollments.sort(Comparator.comparing(
                e -> e.getTraineeCode() != null ? e.getTraineeCode() : ""
        ));

        List<Row> rows = new ArrayList<>();
        for (Enrollment enrollment : enrollments) {
            List<Cell> cells = new ArrayList<>();
            for (Slot slot : slots) {
                String key = buildKey(enrollment.getId(), slot.date(), slot.sectionNo());
                Attendance att = attendanceMap.get(key);
                boolean applicable = isApplicable(slot.date(), enrollment.getEnrolledDate(), enrollment.getEndedDate());
                cells.add(new Cell(
                        slot.date(),
                        slot.sectionNo(),
                        att != null ? att.getStatus() : null,
                        att != null ? att.getNote() : null,
                        applicable
                ));
            }
            rows.add(new Row(
                    enrollment.getId(),
                    enrollment.getTraineeCode(),
                    enrollment.getTraineeName(),
                    enrollment.getStatus() != null ? enrollment.getStatus().name() : null,
                    cells
            ));
        }

        return new ClassAttendanceResponse(
                trainingClass.getId(),
                trainingClass.getCode(),
                activeVersion.getVersion(),
                slots,
                rows
        );
    }

    @Transactional
    public ClassAttendanceResponse saveClassAttendance(Long classId, List<UpdateItem> items) {
        if (items == null) {
            throw new BadRequestException("Items must not be null");
        }

        Set<String> submittedKeys = new HashSet<>();
        for (UpdateItem item : items) {
            if (!submittedKeys.add(buildKey(item.enrollmentId(), item.date(), item.sectionNo()))) {
                throw new BadRequestException("Duplicate attendance item in payload");
            }
        }

        TrainingClass trainingClass = trainingClassRepository.findById(classId).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("TrainingClass", "id", classId));

        CalendarVersion activeVersion = calendarVersionRepository
                .findFirstByTrainingClassIdAndStatus(classId, CalendarStatus.ACTIVE)
                .filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new BadRequestException("Class has no ACTIVE calendar. Please activate the calendar first."));

        List<Slot> validSlots = attendanceRepository.findLearningSlots(activeVersion.getId());
        Set<String> validSlotKeys = validSlots.stream()
                .map(s -> s.date() + "_" + s.sectionNo())
                .collect(Collectors.toSet());

        List<Enrollment> classEnrollments = enrollmentRepository.findWithTraineeByClassId(classId);
        Map<Long, Enrollment> enrollmentMap = classEnrollments.stream()
                .collect(Collectors.toMap(Enrollment::getId, e -> e));

        List<Attendance> existingAttendances = attendanceRepository.findAllByClassId(classId);
        Map<String, Attendance> existingMap = existingAttendances.stream()
                .collect(Collectors.toMap(
                        a -> buildKey(a.getEnrollment().getId(), a.getAttendanceDate(), a.getSectionNo()),
                        a -> a,
                        (existing, replacement) -> existing
                ));

        List<String> changes = new ArrayList<>();
        List<Attendance> toSave = new ArrayList<>();
        List<Attendance> toDelete = new ArrayList<>();

        for (UpdateItem item : items) {
            Enrollment enrollment = enrollmentMap.get(item.enrollmentId());
            if (enrollment == null) {
                throw new BadRequestException("Enrollment " + item.enrollmentId() + " does not belong to class " + classId);
            }

            String slotKey = item.date() + "_" + item.sectionNo();
            if (!validSlotKeys.contains(slotKey)) {
                throw new BadRequestException("Slot (" + item.date() + ", Section " + item.sectionNo() + ") is not a learning session in the active calendar");
            }

            if (!isApplicable(item.date(), enrollment.getEnrolledDate(), enrollment.getEndedDate())) {
                String traineeCode = enrollment.getTraineeCode() != null ? enrollment.getTraineeCode() : item.enrollmentId().toString();
                throw new BadRequestException("Date " + item.date() + " is outside enrollment period for trainee " + traineeCode);
            }

            String key = buildKey(item.enrollmentId(), item.date(), item.sectionNo());
            Attendance existing = existingMap.get(key);
            boolean wasActive = existing != null && Boolean.TRUE.equals(existing.getIsActive());

            if (item.status() == null) {
                if (wasActive) {
                    changes.add(key + ": " + existing.getStatus() + " (" + existing.getNote() + ") -> cleared");
                    toDelete.add(existing);
                }
            } else {
                if (existing != null) {
                    if (wasActive && existing.getStatus() == item.status() && Objects.equals(existing.getNote(), item.note())) continue;
                    changes.add(key + ": " + (wasActive ? existing.getStatus() + " (" + existing.getNote() + ")" : "unrecorded")
                            + " -> " + item.status() + " (" + item.note() + ")");
                    existing.setIsActive(true);
                    existing.setStatus(item.status());
                    existing.setNote(item.note());
                    toSave.add(existing);
                } else {
                    changes.add(key + ": unrecorded -> " + item.status() + " (" + item.note() + ")");
                    Attendance newAttendance = Attendance.builder()
                            .enrollment(enrollment)
                            .attendanceDate(item.date())
                            .sectionNo(item.sectionNo())
                            .status(item.status())
                            .note(item.note())
                            .build();
                    toSave.add(newAttendance);
                }
            }
        }

        if (!toDelete.isEmpty()) {
            toDelete.forEach(item -> item.setIsActive(false));
            attendanceRepository.saveAll(toDelete);
        }
        if (!toSave.isEmpty()) {
            attendanceRepository.saveAll(toSave);
        }

        if (!changes.isEmpty()) {
            classActivityService.recordHistory(trainingClass,
                    ClassActivityAction.ATTENDANCE_UPDATED,
                    "has updated attendance (enrollment_date_section): " + String.join("; ", changes), null);
            if (eventPublisher != null) {
                eventPublisher.publishAttendanceRecorded(classId, changes.size());
            }
        }
        return getClassAttendance(classId);
    }

    private String buildKey(Long enrollmentId, LocalDate date, Integer sectionNo) {
        return enrollmentId + "_" + date + "_" + sectionNo;
    }

    private boolean isApplicable(LocalDate date, LocalDate enrolledDate, LocalDate endedDate) {
        if (enrolledDate == null) {
            return false;
        }
        if (date.isBefore(enrolledDate)) {
            return false;
        }
        return endedDate == null || !date.isAfter(endedDate);
    }
}
