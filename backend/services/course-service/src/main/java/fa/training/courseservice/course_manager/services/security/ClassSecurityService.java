package fa.training.courseservice.course_manager.services.security;

import fa.training.courseservice.course_manager.entites.StaffRole;
import fa.training.courseservice.course_manager.entites.TrainingClass;
import fa.training.courseservice.course_manager.enums.ClassStatus;
import fa.training.courseservice.course_manager.repositories.CalendarVersionRepository;
import fa.training.courseservice.course_manager.repositories.ClassActivityRepository;
import fa.training.courseservice.course_manager.repositories.ClassStaffRepository;
import fa.training.courseservice.course_manager.repositories.EnrollmentRepository;
import fa.training.courseservice.course_manager.repositories.TrainingClassRepository;
import fa.training.courseservice.exception.BadRequestException;
import fa.training.courseservice.exception.ResourceNotFoundException;
import fa.training.courseservice.security.CurrentActor;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Transactional(readOnly = true)
public class ClassSecurityService {

    TrainingClassRepository trainingClassRepository;
    ClassStaffRepository classStaffRepository;
    CalendarVersionRepository calendarVersionRepository;
    EnrollmentRepository enrollmentRepository;
    ClassActivityRepository classActivityRepository;

    public void assertCanViewClass(Long classId) {
        if (classId == null) {
            throw new ResourceNotFoundException("Class ID must not be null");
        }
        CurrentActor principal = getCurrentPrincipal();
        if (isAdmin(principal)) {
            return;
        }

        List<String> roles = classStaffRepository.findRoleCodesByTrainingClassIdAndUserId(classId, principal.requireUserId());
        if (roles.isEmpty()) {
            throw new AccessDeniedException("You do not have permission to view this class.");
        }
    }

    public void assertCanManageClass(Long classId) {
        if (classId == null) {
            throw new ResourceNotFoundException("Class ID must not be null");
        }
        CurrentActor principal = getCurrentPrincipal();
        if (!isAdmin(principal)) {
            // Check role in ClassStaff FIRST
            List<String> roles = classStaffRepository.findRoleCodesByTrainingClassIdAndUserId(classId, principal.requireUserId());
            if (!roles.contains(StaffRole.CLASS_ADMIN)) {
                throw new AccessDeniedException("Only Class Admin can manage this class.");
            }
        }

        // Check closed class status SECOND
        assertNotClosed(classId);
    }

    public void assertCanChangeClassStatus(Long classId) {
        if (classId == null) {
            throw new ResourceNotFoundException("Class ID must not be null");
        }
        CurrentActor principal = getCurrentPrincipal();
        if (isAdmin(principal)) {
            return;
        }

        List<String> roles = classStaffRepository.findRoleCodesByTrainingClassIdAndUserId(classId, principal.requireUserId());
        if (!roles.contains(StaffRole.CLASS_ADMIN)) {
            throw new AccessDeniedException("Only Class Admin can change status for this class.");
        }
        // Closed class check intentionally omitted to allow status transitions
    }

    public void assertCanManageCalendar(Long classId) {
        if (classId == null) {
            throw new ResourceNotFoundException("Class ID must not be null");
        }
        CurrentActor principal = getCurrentPrincipal();
        if (!isAdmin(principal)) {
            // Check role in ClassStaff FIRST
            List<String> roles = classStaffRepository.findRoleCodesByTrainingClassIdAndUserId(classId, principal.requireUserId());
            if (!roles.contains(StaffRole.CLASS_ADMIN) && !roles.contains(StaffRole.MASTER_TRAINER)) {
                throw new AccessDeniedException("Only Master Trainer or Class Admin can manage calendar for this class.");
            }
        }

        // Check closed class status SECOND
        assertNotClosed(classId);
    }

    public void assertCanManageAttendance(Long classId) {
        if (classId == null) {
            throw new ResourceNotFoundException("Class ID must not be null");
        }
        CurrentActor principal = getCurrentPrincipal();
        if (!isAdmin(principal)) {
            // Check role in ClassStaff FIRST
            List<String> roles = classStaffRepository.findRoleCodesByTrainingClassIdAndUserId(classId, principal.requireUserId());
            if (!roles.contains(StaffRole.CLASS_ADMIN) && !roles.contains(StaffRole.MASTER_TRAINER) && !roles.contains(StaffRole.TRAINER)) {
                throw new AccessDeniedException("You do not have permission to manage attendance for this class.");
            }
        }

        // Note: Currently Trainer can edit all sessions of their assigned class. In a future phase, this will be strictly restricted based on CalendarBlock.trainers or ScheduledActivity.pic.
        // Check closed class status SECOND
        assertNotClosed(classId);
    }

    public void assertCanManageMarks(Long classId) {
        if (classId == null) {
            throw new ResourceNotFoundException("Class ID must not be null");
        }
        CurrentActor principal = getCurrentPrincipal();
        if (!isAdmin(principal)) {
            // Check role in ClassStaff FIRST
            List<String> roles = classStaffRepository.findRoleCodesByTrainingClassIdAndUserId(classId, principal.requireUserId());
            if (!roles.contains(StaffRole.CLASS_ADMIN) && !roles.contains(StaffRole.MASTER_TRAINER) && !roles.contains(StaffRole.TRAINER)) {
                throw new AccessDeniedException("You do not have permission to manage marks for this class.");
            }
        }

        // Note: Currently Trainer can edit marks for all topics of their assigned class. Restrict by topic in a future phase.
        // Check closed class status SECOND
        assertNotClosed(classId);
    }

    public void assertCanLockMarks(Long classId) {
        if (classId == null) {
            throw new ResourceNotFoundException("Class ID must not be null");
        }
        CurrentActor principal = getCurrentPrincipal();
        if (!isAdmin(principal)) {
            List<String> roles = classStaffRepository.findRoleCodesByTrainingClassIdAndUserId(classId, principal.requireUserId());
            if (!roles.contains(StaffRole.CLASS_ADMIN) && !roles.contains(StaffRole.MASTER_TRAINER)) {
                throw new AccessDeniedException("You do not have permission to lock marks for this class.");
            }
            assertNotClosed(classId);
        }
    }

    public void assertCanUnlockMarks(Long classId) {
        if (classId == null) {
            throw new ResourceNotFoundException("Class ID must not be null");
        }
        CurrentActor principal = getCurrentPrincipal();
        if (!isAdmin(principal)) {
            List<String> roles = classStaffRepository.findRoleCodesByTrainingClassIdAndUserId(classId, principal.requireUserId());
            if (!roles.contains(StaffRole.CLASS_ADMIN)) {
                throw new AccessDeniedException("You do not have permission to unlock marks for this class.");
            }
        }
        assertNotClosed(classId);
    }

    public void assertCanViewActivities(Long classId) {
        if (classId == null) {
            throw new ResourceNotFoundException("Class ID must not be null");
        }
        CurrentActor principal = getCurrentPrincipal();
        if (isAdmin(principal)) {
            return;
        }

        List<String> roles = classStaffRepository.findRoleCodesByTrainingClassIdAndUserId(classId, principal.requireUserId());
        if (!roles.contains(StaffRole.CLASS_ADMIN) && !roles.contains(StaffRole.MASTER_TRAINER)) {
            throw new AccessDeniedException("Trainers do not have access to class activity logs.");
        }
    }

    public Long resolveClassIdByVersionId(Long versionId) {
        return calendarVersionRepository.findById(versionId)
                .map(cv -> cv.getTrainingClass().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Calendar version not found with id: " + versionId));
    }

    public Long resolveClassIdByEnrollmentId(Long enrollmentId) {
        return enrollmentRepository.findById(enrollmentId)
                .map(e -> e.getTrainingClass().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Enrollment not found with id: " + enrollmentId));
    }

    public Long resolveClassIdByActivityId(Long activityId) {
        return classActivityRepository.findById(activityId)
                .map(a -> a.getTrainingClass().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Class activity not found with id: " + activityId));
    }

    private void assertNotClosed(Long classId) {
        TrainingClass tc = trainingClassRepository.findById(classId)
                .orElseThrow(() -> new ResourceNotFoundException("Training class not found with id: " + classId));
        if (tc.getStatus() == ClassStatus.COMPLETED || tc.getStatus() == ClassStatus.CANCELLED) {
            throw new BadRequestException("Closed classes cannot be modified.");
        }
    }

    public static boolean isAdmin(CurrentActor principal) {
        if (principal == null) return false;
        return principal.hasRole("ROLE_ADMIN") || principal.hasRole("ADMIN");
    }

    public CurrentActor getCurrentPrincipal() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || !(auth.getPrincipal() instanceof CurrentActor principal)) {
            throw new AccessDeniedException("Full authentication is required to access this resource.");
        }
        return principal;
    }
}
