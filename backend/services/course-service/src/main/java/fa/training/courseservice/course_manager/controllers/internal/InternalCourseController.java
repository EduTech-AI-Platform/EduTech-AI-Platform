package fa.training.courseservice.course_manager.controllers.internal;

import fa.training.courseservice.course_manager.entites.Attendance;
import fa.training.courseservice.course_manager.entites.ClassStaff;
import fa.training.courseservice.course_manager.entites.Enrollment;
import fa.training.courseservice.course_manager.entites.TechnicalGroup;
import fa.training.courseservice.course_manager.entites.TrainingClass;
import fa.training.courseservice.course_manager.enums.AttendanceStatus;
import fa.training.courseservice.course_manager.enums.ClassStatus;
import fa.training.courseservice.course_manager.enums.EnrollmentStatus;
import fa.training.courseservice.course_manager.repositories.AttendanceRepository;
import fa.training.courseservice.course_manager.repositories.ClassStaffRepository;
import fa.training.courseservice.course_manager.repositories.EnrollmentRepository;
import fa.training.courseservice.course_manager.repositories.TrainingClassRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Internal query endpoints consumed by user-service (CourseQueryClient).
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/internal/managed-trainees")
@Transactional(readOnly = true)
public class InternalCourseController {

    private final ClassStaffRepository classStaffRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final TrainingClassRepository trainingClassRepository;
    private final AttendanceRepository attendanceRepository;

    @GetMapping("/managing-check")
    public Boolean isManagingClass(
            @RequestParam Long classId,
            @RequestParam Long userId,
            @RequestParam Collection<String> roleCodes
    ) {
        if (classId == null || userId == null || roleCodes == null || roleCodes.isEmpty()) {
            return false;
        }
        Set<String> allowed = roleCodes.stream()
                .filter(Objects::nonNull)
                .map(s -> s.toUpperCase(Locale.ROOT))
                .collect(Collectors.toSet());
        return classStaffRepository.findRoleCodesByTrainingClassIdAndUserId(classId, userId).stream()
                .anyMatch(code -> code != null && allowed.contains(code.toUpperCase(Locale.ROOT)));
    }

    @GetMapping("/class-counts")
    public Map<Long, Long> getClassCounts(
            @RequestParam Collection<Long> userIds,
            @RequestParam Collection<String> roleCodes
    ) {
        if (userIds == null || userIds.isEmpty() || roleCodes == null || roleCodes.isEmpty()) {
            return Map.of();
        }
        Set<String> allowed = roleCodes.stream()
                .filter(Objects::nonNull)
                .map(s -> s.toUpperCase(Locale.ROOT))
                .collect(Collectors.toSet());
        Map<Long, Long> result = new HashMap<>();
        for (Long uid : userIds) {
            long count = classStaffRepository.findByUserIdAndIsActiveTrue(uid).stream()
                    .filter(cs -> cs.getTrainingClass() != null && Boolean.TRUE.equals(cs.getTrainingClass().getIsActive()))
                    .filter(cs -> cs.getRole() != null && Boolean.TRUE.equals(cs.getRole().getIsActive())
                            && cs.getRole().getCode() != null && allowed.contains(cs.getRole().getCode().toUpperCase(Locale.ROOT)))
                    .map(cs -> cs.getTrainingClass().getId())
                    .distinct()
                    .count();
            result.put(uid, count);
        }
        return result;
    }

    @GetMapping("/instructor-ids")
    public List<Long> getInstructorIds(@RequestParam Collection<String> roleCodes) {
        if (roleCodes == null || roleCodes.isEmpty()) {
            return List.of();
        }
        Set<String> allowed = roleCodes.stream()
                .filter(Objects::nonNull)
                .map(s -> s.toUpperCase(Locale.ROOT))
                .collect(Collectors.toSet());
        return classStaffRepository.findAll().stream()
                .filter(cs -> Boolean.TRUE.equals(cs.getIsActive()))
                .filter(cs -> cs.getTrainingClass() != null && Boolean.TRUE.equals(cs.getTrainingClass().getIsActive()))
                .filter(cs -> cs.getRole() != null && Boolean.TRUE.equals(cs.getRole().getIsActive())
                        && cs.getRole().getCode() != null && allowed.contains(cs.getRole().getCode().toUpperCase(Locale.ROOT)))
                .map(ClassStaff::getUserId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
    }

    @GetMapping("/teaching-classes")
    public List<TeachingClassResponse> getTeachingClasses(
            @RequestParam Long userId,
            @RequestParam Collection<String> roleCodes,
            @RequestParam(required = false) Collection<ClassStatus> classStatuses
    ) {
        if (userId == null || roleCodes == null || roleCodes.isEmpty()) {
            return List.of();
        }
        Set<String> allowedRoles = roleCodes.stream()
                .filter(Objects::nonNull)
                .map(s -> s.toUpperCase(Locale.ROOT))
                .collect(Collectors.toSet());
        Set<ClassStatus> allowedStatuses = classStatuses == null || classStatuses.isEmpty()
                ? null
                : Set.copyOf(classStatuses);

        List<ClassStaff> assignments = classStaffRepository.findByUserIdAndIsActiveTrue(userId).stream()
                .filter(cs -> cs.getTrainingClass() != null && Boolean.TRUE.equals(cs.getTrainingClass().getIsActive()))
                .filter(cs -> allowedStatuses == null || allowedStatuses.contains(cs.getTrainingClass().getStatus()))
                .filter(cs -> cs.getRole() != null && Boolean.TRUE.equals(cs.getRole().getIsActive())
                        && cs.getRole().getCode() != null && allowedRoles.contains(cs.getRole().getCode().toUpperCase(Locale.ROOT)))
                .toList();

        Map<Long, List<ClassStaff>> byClass = assignments.stream()
                .collect(Collectors.groupingBy(cs -> cs.getTrainingClass().getId(), LinkedHashMap::new, Collectors.toList()));

        if (byClass.isEmpty()) {
            return List.of();
        }

        Map<Long, Long> traineeCounts = enrollmentRepository.countTraineesByClassIds(byClass.keySet()).stream()
                .collect(Collectors.toMap(
                        EnrollmentRepository.ClassTraineeCount::getClassId,
                        EnrollmentRepository.ClassTraineeCount::getTraineeCount
                ));

        return byClass.values().stream()
                .map(list -> {
                    TrainingClass tc = list.get(0).getTrainingClass();
                    List<String> myRoles = list.stream()
                            .map(cs -> cs.getRole().getCode())
                            .distinct()
                            .toList();
                    return new TeachingClassResponse(
                            tc.getId(),
                            tc.getCode(),
                            tc.getName(),
                            tc.getStatus() != null ? tc.getStatus().name() : null,
                            myRoles,
                            tc.getExpectedStartDate(),
                            tc.getExpectedEndDate(),
                            tc.getActualStartDate(),
                            tc.getActualEndDate(),
                            traineeCounts.getOrDefault(tc.getId(), 0L)
                    );
                })
                .toList();
    }

    @GetMapping("/classes/{classId}/trainees")
    public List<ManagedTraineeResponse> getClassTrainees(
            @PathVariable Long classId,
            @RequestParam(required = false) Collection<EnrollmentStatus> statuses,
            @RequestParam(required = false) String search
    ) {
        Set<EnrollmentStatus> statusSet = statuses == null || statuses.isEmpty() ? null : Set.copyOf(statuses);
        String q = search != null && !search.isBlank() ? search.trim().toLowerCase(Locale.ROOT) : null;

        return enrollmentRepository.findByTrainingClassId(classId).stream()
                .filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .filter(e -> statusSet == null || statusSet.contains(e.getStatus()))
                .filter(e -> {
                    if (q == null) return true;
                    return contains(e.getTraineeCode(), q)
                            || contains(e.getTraineeName(), q)
                            || contains(e.getTraineeEmail(), q)
                            || contains(e.getTraineeAccount(), q);
                })
                .map(e -> new ManagedTraineeResponse(
                        e.getId(),
                        e.getTraineeId(),
                        e.getTraineeCode(),
                        e.getTraineeName(),
                        e.getTraineeEmail(),
                        e.getTraineeAccount(),
                        e.getStatus() != null ? e.getStatus().name() : null,
                        e.getEnrolledDate()
                ))
                .toList();
    }

    @GetMapping("/departments/{departmentId}/class-count")
    public Long countClassesByDepartment(@PathVariable Long departmentId) {
        if (departmentId == null) return 0L;
        return trainingClassRepository.findAll().stream()
                .filter(tc -> Boolean.TRUE.equals(tc.getIsActive()) && departmentId.equals(tc.getDepartmentId()))
                .count();
    }

    @GetMapping("/trainees/{traineeId}/engagement")
    public TraineeEngagementSummary getTraineeEngagement(@PathVariable Long traineeId) {
        List<Enrollment> enrollments = enrollmentRepository
                .findByTraineeIdAndIsActiveTrueAndTrainingClassIsActiveTrueOrderByEnrolledDateDesc(traineeId);
        int activeEnrollmentCount = (int) enrollments.stream()
                .filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE)
                .count();

        List<Attendance> attendances = attendanceRepository.findByEnrollmentTraineeIdAndIsActiveTrue(traineeId);
        int totalAtt = attendances.size();
        long presentCount = attendances.stream()
                .filter(a -> a.getStatus() == AttendanceStatus.PRESENT || a.getStatus() == AttendanceStatus.LATE)
                .count();
        double rate = totalAtt > 0 ? Math.round((presentCount * 1000.0) / totalAtt) / 10.0 : 0.0;

        List<TargetSkillInfo> targetSkills = enrollments.stream()
                .map(Enrollment::getTrainingClass)
                .filter(Objects::nonNull)
                .map(TrainingClass::getSkill)
                .filter(Objects::nonNull)
                .collect(Collectors.toMap(
                        TechnicalGroup::getCode,
                        s -> new TargetSkillInfo(s.getCode(), s.getName()),
                        (a, b) -> a,
                        LinkedHashMap::new
                ))
                .values().stream()
                .toList();

        return new TraineeEngagementSummary(activeEnrollmentCount, totalAtt, rate, targetSkills);
    }

    private boolean contains(String value, String queryLower) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(queryLower);
    }

    public record TeachingClassResponse(
            Long classId,
            String code,
            String name,
            String status,
            List<String> myRoles,
            LocalDate expectedStartDate,
            LocalDate expectedEndDate,
            LocalDate actualStartDate,
            LocalDate actualEndDate,
            long traineeCount
    ) {}

    public record ManagedTraineeResponse(
            Long enrollmentId,
            Long traineeId,
            String traineeCode,
            String fullName,
            String email,
            String fptAccount,
            String enrollmentStatus,
            LocalDate enrolledDate
    ) {}

    public record TraineeEngagementSummary(
            int activeEnrollmentCount,
            int attendanceRecordCount,
            double attendanceRate,
            List<TargetSkillInfo> targetSkills
    ) {}

    public record TargetSkillInfo(String code, String name) {}
}
