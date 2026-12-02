package fa.training.userservice.usermanagement.managedtrainee;

import fa.training.userservice.base.dataio.common.FileFormat;
import fa.training.userservice.base.dataio.exporter.service.ExportService;
import fa.training.userservice.usermanagement.managedtrainee.enums.ClassStatus;
import fa.training.userservice.usermanagement.managedtrainee.enums.EnrollmentStatus;
import fa.training.userservice.exception.error.ErrorResponse;
import fa.training.userservice.usermanagement.audit.annotation.AuditLog;
import fa.training.userservice.usermanagement.managedtrainee.dto.InstructorOptionResponse;
import fa.training.userservice.usermanagement.managedtrainee.dto.ManagedTraineeResponse;
import fa.training.userservice.usermanagement.managedtrainee.dto.TeachingClassResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletResponse;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Administrators / managers view which trainees a given instructor manages.
 * Department-scoped callers only see instructors inside their departments.
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/instructor-trainees")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Instructor Trainees", description = "View which trainees an instructor manages")
public class InstructorTraineeController {

    ManagedTraineeService service;
    ExportService exportService;

    @GetMapping("/instructors")
    @Operation(summary = "Instructor picker",
            description = "Active users who are TRAINER / MASTER_TRAINER of at least one class, within the caller's scope")
    public Page<InstructorOptionResponse> searchInstructors(
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20) Pageable pageable
    ) {
        return service.searchInstructors(search, pageable);
    }

    @GetMapping("/instructors/{userId}/classes")
    @Operation(summary = "Classes taught by an instructor", description = "Defaults to ONGOING classes")
    public List<TeachingClassResponse> getInstructorTeachingClasses(
            @PathVariable Long userId,
            @RequestParam(required = false) List<ClassStatus> classStatuses
    ) {
        return service.getInstructorTeachingClasses(userId, classStatuses);
    }

    @GetMapping("/instructors/{userId}/classes/{classId}/trainees")
    @Operation(summary = "Trainees of one class taught by an instructor",
            description = "Defaults to ACTIVE + ENROLLED when enrollmentStatuses is empty. "
                    + "Sort fields: traineeCode, fullName, email, fptAccount, enrollmentStatus, enrolledDate")
    public Page<ManagedTraineeResponse> getInstructorClassTrainees(
            @PathVariable Long userId,
            @PathVariable Long classId,
            @RequestParam(required = false) List<EnrollmentStatus> enrollmentStatuses,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 10) Pageable pageable
    ) {
        return service.getInstructorClassTrainees(userId, classId, enrollmentStatuses, search, pageable);
    }

    @GetMapping("/instructors/{userId}/classes/{classId}/trainees/export")
    @AuditLog(action = "INSTRUCTOR_TRAINEE_EXPORT", object = "#classId")
    @Operation(summary = "Export trainees of one class taught by an instructor")
    public void exportInstructorClassTrainees(
            @PathVariable Long userId,
            @PathVariable Long classId,
            @RequestParam(defaultValue = "EXCEL") FileFormat format,
            @RequestParam(required = false) List<EnrollmentStatus> enrollmentStatuses,
            @RequestParam(required = false) String search,
            HttpServletResponse response
    ) throws IOException {
        List<ManagedTraineeResponse> rows =
                service.getInstructorClassTraineesForExport(userId, classId, enrollmentStatuses, search);
        exportService.export(format, rows, ManagedTraineeResponse.class, response);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErrorResponse> handleInvalidParameter(MethodArgumentTypeMismatchException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(new ErrorResponse(
                HttpStatus.BAD_REQUEST.value(),
                "Invalid value '" + ex.getValue() + "' for parameter '" + ex.getName() + "'",
                LocalDateTime.now()));
    }
}
