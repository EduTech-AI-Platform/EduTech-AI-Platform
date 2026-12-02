package fa.training.userservice.usermanagement.managedtrainee;

import fa.training.userservice.base.dataio.common.FileFormat;
import fa.training.userservice.base.dataio.exporter.service.ExportService;
import fa.training.userservice.usermanagement.managedtrainee.enums.ClassStatus;
import fa.training.userservice.usermanagement.managedtrainee.enums.EnrollmentStatus;
import fa.training.userservice.exception.error.ErrorResponse;
import fa.training.userservice.security.UserPrincipal;
import fa.training.userservice.usermanagement.audit.annotation.AuditLog;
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
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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
 * Instructor views the trainees of the classes they teach (TRAINER / MASTER_TRAINER).
 * The instructor is always the authenticated user; identity parameters in the request are ignored.
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/me/teaching-classes")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "My Trainees", description = "Instructor views the trainees of the classes they teach")
public class MyTraineeController {

    ManagedTraineeService service;
    ExportService exportService;

    @GetMapping
    @Operation(summary = "Classes I teach", description = "Defaults to ONGOING classes when classStatuses is empty")
    public List<TeachingClassResponse> getMyTeachingClasses(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) List<ClassStatus> classStatuses
    ) {
        return service.getMyTeachingClasses(currentUserId(principal), classStatuses);
    }

    @GetMapping("/{classId}/trainees")
    @Operation(summary = "Trainees of one class I teach",
            description = "Defaults to ACTIVE + ENROLLED when enrollmentStatuses is empty. "
                    + "Sort fields: traineeCode, fullName, email, fptAccount, enrollmentStatus, enrolledDate")
    public Page<ManagedTraineeResponse> getMyClassTrainees(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long classId,
            @RequestParam(required = false) List<EnrollmentStatus> enrollmentStatuses,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 10) Pageable pageable
    ) {
        return service.getMyClassTrainees(currentUserId(principal), classId, enrollmentStatuses, search, pageable);
    }

    @GetMapping("/{classId}/trainees/export")
    @AuditLog(action = "MY_TRAINEE_EXPORT", object = "#classId")
    @Operation(summary = "Export trainees of one class I teach")
    public void exportMyClassTrainees(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long classId,
            @RequestParam(defaultValue = "EXCEL") FileFormat format,
            @RequestParam(required = false) List<EnrollmentStatus> enrollmentStatuses,
            @RequestParam(required = false) String search,
            HttpServletResponse response
    ) throws IOException {
        List<ManagedTraineeResponse> rows =
                service.getMyClassTraineesForExport(currentUserId(principal), classId, enrollmentStatuses, search);
        exportService.export(format, rows, ManagedTraineeResponse.class, response);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErrorResponse> handleInvalidParameter(MethodArgumentTypeMismatchException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(new ErrorResponse(
                HttpStatus.BAD_REQUEST.value(),
                "Invalid value '" + ex.getValue() + "' for parameter '" + ex.getName() + "'",
                LocalDateTime.now()));
    }

    private static Long currentUserId(UserPrincipal principal) {
        if (principal == null || principal.getUser() == null) {
            throw new AccessDeniedException("Authentication is required");
        }
        return principal.getUser().getId();
    }
}
