package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.course_manager.dtos.requests.CalendarActivateRequest;
import fa.training.courseservice.course_manager.dtos.requests.CalendarRecalculatePreviewRequest;
import fa.training.courseservice.course_manager.dtos.requests.CalendarSaveAsNewRequest;
import fa.training.courseservice.course_manager.dtos.requests.CalendarSaveDraftRequest;
import fa.training.courseservice.course_manager.dtos.responses.CalendarActivationPreviewResponse;
import fa.training.courseservice.course_manager.dtos.responses.CalendarBlockResponse;
import fa.training.courseservice.course_manager.dtos.responses.CalendarDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.CalendarOverviewChartResponse;
import fa.training.courseservice.course_manager.dtos.responses.CalendarVersionSummaryResponse;
import fa.training.courseservice.course_manager.dtos.responses.OccupiedTrainerSlotResponse;
import fa.training.courseservice.course_manager.dtos.responses.OccupiedRoomSlotResponse;
import fa.training.courseservice.course_manager.dtos.responses.StudentScheduleResponses.Classes;
import fa.training.courseservice.course_manager.dtos.responses.StudentScheduleResponses.Next;
import fa.training.courseservice.course_manager.dtos.responses.StudentScheduleResponses.Schedule;
import fa.training.courseservice.course_manager.services.calendar.CalendarService;
import fa.training.courseservice.course_manager.services.security.ClassSecurityService;
import fa.training.courseservice.security.CurrentActor;
import fa.training.courseservice.init.annotation.ResourceMenu;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;


@RestController
@RequestMapping("/api")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Training Calendar", description = "APIs for managing training class calendar versions, milestones, and schedules")
@ResourceMenu(
        title = "My Calendar",
        group = "Personal",
        icon = "calendar",
        url = "/my-calendar",
        order = 1,
        permission = "SCHEDULE_READ_SELF"
)
public class CalendarController {

    CalendarService calendarService;
    ClassSecurityService classSecurityService;

    @Autowired
    public CalendarController(CalendarService calendarService, ClassSecurityService classSecurityService) {
        this.calendarService = calendarService;
        this.classSecurityService = classSecurityService;
    }

    public CalendarController(CalendarService calendarService) {
        this(calendarService, null);
    }

    @GetMapping("/me/training-classes")
    @PreAuthorize("hasAuthority('SCHEDULE_READ_SELF') or hasRole('ADMIN')")
    public Classes getStudentClasses(@AuthenticationPrincipal CurrentActor principal) {
        return calendarService.getStudentClasses(principal.requireUserId());
    }

    @GetMapping("/me/schedule")
    @PreAuthorize("hasAuthority('SCHEDULE_READ_SELF') or hasRole('ADMIN')")
    public Schedule getStudentSchedule(@AuthenticationPrincipal CurrentActor principal,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long classId) {
        return calendarService.getStudentSchedule(principal.requireUserId(), from, to, classId);
    }

    @GetMapping("/me/schedule/next")
    @PreAuthorize("hasAuthority('SCHEDULE_READ_SELF') or hasRole('ADMIN')")
    public Next getNextStudentSession(@AuthenticationPrincipal CurrentActor principal, @RequestParam(required = false) Long classId) {
        return calendarService.getNextStudentSession(principal.requireUserId(), classId);
    }

    @ExceptionHandler({MissingServletRequestParameterException.class, MethodArgumentTypeMismatchException.class})
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> invalidQuery() {
        return Map.of("message", "Invalid calendar query: dates must use YYYY-MM-DD and IDs must be numeric.");
    }

    @GetMapping("/training-classes/{classId}/calendars")
    @Operation(summary = "Get all calendar versions for a training class")
    @PreAuthorize("hasAnyAuthority('CALENDAR_READ', 'CLASS_READ', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<List<CalendarVersionSummaryResponse>> getCalendarsByClass(@PathVariable Long classId) {
        if (classSecurityService != null) {
            classSecurityService.assertCanViewClass(classId);
        }
        return ResponseEntity.ok(calendarService.getVersionsByClass(classId));
    }

    @PostMapping("/training-classes/{classId}/calendars/generate")
    @Operation(summary = "Generate initial calendar draft 1.0 for a training class")
    @PreAuthorize("hasAnyAuthority('CALENDAR_UPDATE', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<CalendarDetailResponse> generateCalendar(@PathVariable Long classId) {
        if (classSecurityService != null) {
            classSecurityService.assertCanManageCalendar(classId);
        }
        return ResponseEntity.ok(calendarService.generateInitialCalendar(classId));
    }

    @GetMapping("/calendars/{versionId}")
    @Operation(summary = "Get details of a specific calendar version")
    @PreAuthorize("hasAnyAuthority('CALENDAR_READ', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<CalendarDetailResponse> getCalendarDetail(@PathVariable Long versionId) {
        if (classSecurityService != null) {
            classSecurityService.assertCanViewClass(classSecurityService.resolveClassIdByVersionId(versionId));
        }
        return ResponseEntity.ok(calendarService.getCalendarDetail(versionId));
    }

    @PostMapping("/calendars/{versionId}/recalculate-preview")
    @Operation(summary = "Preview recalculation results when modifying blocks or slot patterns without saving")
    @PreAuthorize("hasAnyAuthority('CALENDAR_READ', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<CalendarDetailResponse> previewRecalculate(
            @PathVariable Long versionId,
            @Valid @RequestBody CalendarRecalculatePreviewRequest request) {
        if (classSecurityService != null) {
            classSecurityService.assertCanViewClass(classSecurityService.resolveClassIdByVersionId(versionId));
        }
        return ResponseEntity.ok(calendarService.previewRecalculate(versionId, request));
    }

    @PutMapping("/calendars/{versionId}")
    @Operation(summary = "Save changes overwriting the current DRAFT calendar version")
    @PreAuthorize("hasAnyAuthority('CALENDAR_UPDATE', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<CalendarDetailResponse> saveDraft(
            @PathVariable Long versionId,
            @Valid @RequestBody CalendarSaveDraftRequest request) {
        if (classSecurityService != null) {
            classSecurityService.assertCanManageCalendar(classSecurityService.resolveClassIdByVersionId(versionId));
        }
        return ResponseEntity.ok(calendarService.saveDraft(versionId, request));
    }

    @PostMapping("/calendars/{versionId}/save-as-new")
    @Operation(summary = "Save calendar as a new version with required change reason")
    @PreAuthorize("hasAnyAuthority('CALENDAR_UPDATE', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<CalendarDetailResponse> saveAsNewVersion(
            @PathVariable Long versionId,
            @Valid @RequestBody CalendarSaveAsNewRequest request) {
        if (classSecurityService != null) {
            classSecurityService.assertCanManageCalendar(classSecurityService.resolveClassIdByVersionId(versionId));
        }
        return ResponseEntity.ok(calendarService.saveAsNewVersion(versionId, request));
    }

    @GetMapping("/calendars/{versionId}/activation-preview")
    @Operation(summary = "Preview activation data including proposed milestones and trainee impact (Step 1 and Step 2)")
    @PreAuthorize("hasAnyAuthority('CALENDAR_READ', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<CalendarActivationPreviewResponse> getActivationPreview(@PathVariable Long versionId) {
        if (classSecurityService != null) {
            classSecurityService.assertCanViewClass(classSecurityService.resolveClassIdByVersionId(versionId));
        }
        return ResponseEntity.ok(calendarService.getActivationPreview(versionId));
    }

    @PostMapping("/calendars/{versionId}/activate")
    @Operation(summary = "Activate a calendar draft version and deactivate previous active versions")
    @PreAuthorize("hasAnyAuthority('CALENDAR_ACTIVATE', 'CALENDAR_UPDATE', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<CalendarDetailResponse> activateCalendar(
            @PathVariable Long versionId,
            @RequestBody(required = false) CalendarActivateRequest request) {
        if (classSecurityService != null) {
            classSecurityService.assertCanManageCalendar(classSecurityService.resolveClassIdByVersionId(versionId));
        }
        return ResponseEntity.ok(calendarService.activateCalendar(versionId, request));
    }

    @GetMapping("/calendars/{versionId}/overview-chart")
    @Operation(summary = "Get overview timeline data for Gantt chart modal")
    @PreAuthorize("hasAnyAuthority('CALENDAR_READ', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<CalendarOverviewChartResponse> getOverviewChart(@PathVariable Long versionId) {
        if (classSecurityService != null) {
            classSecurityService.assertCanViewClass(classSecurityService.resolveClassIdByVersionId(versionId));
        }
        return ResponseEntity.ok(calendarService.getOverviewChart(versionId));
    }

    @GetMapping("/calendars/{versionId}/occupied-rooms")
    @Operation(summary = "Get occupied room slots from other active classes")
    @PreAuthorize("hasAnyAuthority('CALENDAR_READ', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<List<OccupiedRoomSlotResponse>> getOccupiedRooms(@PathVariable Long versionId) {
        if (classSecurityService != null) {
            classSecurityService.assertCanViewClass(classSecurityService.resolveClassIdByVersionId(versionId));
        }
        return ResponseEntity.ok(calendarService.getOccupiedRooms(versionId));
    }

    @GetMapping("/calendars/{versionId}/export")
    @Operation(summary = "Export calendar to CSV/Excel format (standard or detailed)")
    @PreAuthorize("hasAnyAuthority('CALENDAR_EXPORT', 'CALENDAR_READ', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<byte[]> exportCalendar(
            @PathVariable Long versionId,
            @RequestParam(defaultValue = "detailed") String type) {
        if (classSecurityService != null) {
            classSecurityService.assertCanViewClass(classSecurityService.resolveClassIdByVersionId(versionId));
        }
        byte[] content = calendarService.exportCalendar(versionId, type);
        CalendarDetailResponse detail = calendarService.getCalendarDetail(versionId);
        String baseName = detail != null && detail.getCalendarName() != null ? detail.getCalendarName() : ("calendar_" + versionId);
        String filename = baseName + ("detailed".equalsIgnoreCase(type) ? "" : "_overview") + ".xlsx";

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(content);
    }

    @GetMapping("/calendars/topic-block-template")
    @Operation(summary = "Get block template from Topic syllabus for Add topic with syllabus")
    @PreAuthorize("hasAnyAuthority('CALENDAR_READ', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<CalendarBlockResponse> getTopicBlockTemplate(
            @RequestParam Long topicId,
            @RequestParam(required = false) Long slotPatternId,
            @RequestParam(defaultValue = "false") boolean combine) {
        return ResponseEntity.ok(calendarService.getTopicBlockTemplate(topicId, slotPatternId, combine));
    }

    @PostMapping("/calendars/{versionId}/reload-from-syllabus")
    @Operation(summary = "Reload all topic blocks and days directly from the latest Topic syllabus")
    @PreAuthorize("hasAnyAuthority('CALENDAR_UPDATE', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<CalendarDetailResponse> reloadFromTopicSyllabus(@PathVariable Long versionId) {
        if (classSecurityService != null) {
            classSecurityService.assertCanManageCalendar(classSecurityService.resolveClassIdByVersionId(versionId));
        }
        return ResponseEntity.ok(calendarService.reloadFromTopicSyllabus(versionId));
    }

    @GetMapping("/calendars/{versionId}/occupied-trainers")
    @Operation(summary = "Get occupied trainer slots from other active classes overlapping with this calendar version")
    @PreAuthorize("hasAnyAuthority('CALENDAR_READ', 'CLASS_READ', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<List<OccupiedTrainerSlotResponse>> getOccupiedTrainers(@PathVariable Long versionId) {
        return ResponseEntity.ok(calendarService.getOccupiedTrainers(versionId));
    }
}
