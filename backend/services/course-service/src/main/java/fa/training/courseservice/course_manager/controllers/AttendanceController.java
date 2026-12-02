package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.course_manager.dtos.AttendanceDtos.ClassAttendanceResponse;
import fa.training.courseservice.course_manager.dtos.AttendanceDtos.MyAttendanceResponse;
import fa.training.courseservice.course_manager.dtos.AttendanceDtos.UpdateItem;
import fa.training.courseservice.course_manager.services.attendance.AttendanceService;
import fa.training.courseservice.course_manager.services.security.ClassSecurityService;
import fa.training.courseservice.security.CurrentActor;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Class Attendance", description = "Session-based attendance tracking for training classes")
public class AttendanceController {

    AttendanceService attendanceService;
    ClassSecurityService classSecurityService;

    @GetMapping("/me/attendance")
    @Operation(summary = "Get personal attendance summary and history for logged-in trainee")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<MyAttendanceResponse> getMyAttendance(
            @AuthenticationPrincipal CurrentActor principal,
            @RequestParam(required = false) Long classId) {
        return ResponseEntity.ok(attendanceService.getMyAttendance(principal.requireUserId(), classId));
    }

    @GetMapping("/training-classes/{classId}/attendance")
    @Operation(summary = "Get slot-based attendance matrix for a training class")
    @PreAuthorize("hasAnyAuthority('ATTENDANCE_READ', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<ClassAttendanceResponse> getClassAttendance(@PathVariable Long classId) {
        classSecurityService.assertCanViewClass(classId);
        return ResponseEntity.ok(attendanceService.getClassAttendance(classId));
    }

    @PutMapping("/training-classes/{classId}/attendance")
    @Operation(summary = "Update slot-based attendance matrix for a training class")
    @PreAuthorize("hasAnyAuthority('ATTENDANCE_UPDATE', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<ClassAttendanceResponse> saveClassAttendance(
            @PathVariable Long classId,
            @Valid @RequestBody List<@Valid UpdateItem> items) {
        classSecurityService.assertCanManageAttendance(classId);
        return ResponseEntity.ok(attendanceService.saveClassAttendance(classId, items));
    }
}
