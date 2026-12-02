package fa.training.courseservice.course_manager.controllers;
import org.springframework.beans.factory.annotation.Autowired;

import fa.training.courseservice.exception.error.ErrorResponse;
import fa.training.courseservice.exception.error.ValidationErrorResponse;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.BindException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import fa.training.courseservice.base.dataio.common.FileFormat;
import fa.training.courseservice.base.dataio.exporter.service.ExportService;
import fa.training.courseservice.course_manager.dtos.requests.ClassActivityRequest;
import fa.training.courseservice.course_manager.dtos.responses.ClassActivityResponse;
import fa.training.courseservice.course_manager.entites.ClassActivity;
import fa.training.courseservice.course_manager.enums.ClassActivityType;
import fa.training.courseservice.course_manager.services.class_activity.ClassActivityService;
import fa.training.courseservice.course_manager.services.security.ClassSecurityService;
import fa.training.courseservice.course_manager.utils.ClassActivityFilter;
import fa.training.courseservice.exception.BadRequestException;
import fa.training.courseservice.usermanagement.audit.annotation.AuditLog;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.data.domain.*;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.util.Set;

@RestController
@RequestMapping("/api")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ClassActivityController {
    ClassActivityService activities;
    ExportService exportService;
    ClassSecurityService classSecurityService;

    @Autowired
    public ClassActivityController(ClassActivityService activities, ExportService exportService, ClassSecurityService classSecurityService) {
        this.activities = activities;
        this.exportService = exportService;
        this.classSecurityService = classSecurityService;
    }

    public ClassActivityController(ClassActivityService activities, ExportService exportService) {
        this(activities, exportService, null);
    }

    @GetMapping("/class-activities")
    public ResponseEntity<Page<ClassActivityResponse>> getAll(
            @PageableDefault(size = 20, sort = {"createdAt", "id"}, direction = Sort.Direction.DESC) Pageable pageable,
            @RequestParam(required = false) String search, @ModelAttribute ClassActivityFilter filter) {
        return ResponseEntity.ok(activities.getAll(pageable, search, filter));
    }

    @GetMapping("/class-activities/{id}")
    public ResponseEntity<ClassActivityResponse> getById(@PathVariable Long id) {
        classSecurityService.assertCanViewActivities(classSecurityService.resolveClassIdByActivityId(id));
        return ResponseEntity.ok(activities.getById(id));
    }

    @GetMapping("/training-classes/{classId}/activities")
    public ResponseEntity<Page<ClassActivityResponse>> getForClass(
            @PathVariable Long classId, @RequestParam(required = false) Set<ClassActivityType> types,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        classSecurityService.assertCanViewActivities(classId);
        return ResponseEntity.ok(activities.getActivities(classId, types, page, size));
    }

    // User writes always create comments; History is written only by business services.
    @PostMapping({"/class-activities", "/training-classes/{classId}/activities"})
    @AuditLog(action = "CLASS_ACTIVITY_CREATE", object = "#classId == null ? #request.trainingClassId : #classId")
    public ResponseEntity<ClassActivityResponse> create(
            @PathVariable(required = false) Long classId, @Valid @RequestBody ClassActivityRequest request) {
        if (classId != null) request.setTrainingClassId(classId);
        Long targetClassId = classId != null ? classId : request.getTrainingClassId();
        classSecurityService.assertCanViewActivities(targetClassId);
        return ResponseEntity.status(201).body(activities.createComment(request.getTrainingClassId(), request));
    }

    @PutMapping({"/class-activities/{id}", "/training-classes/{classId}/activities/{id}"})
    @AuditLog(action = "CLASS_ACTIVITY_UPDATE", object = "#id")
    public ResponseEntity<ClassActivityResponse> update(@PathVariable Long id,
            @PathVariable(required = false) Long classId, @Valid @RequestBody ClassActivityRequest request) {
        Long targetClassId = classId != null ? classId : classSecurityService.resolveClassIdByActivityId(id);
        classSecurityService.assertCanViewActivities(targetClassId);
        return ResponseEntity.ok(activities.updateComment(classId, id, request));
    }

    @DeleteMapping({"/class-activities/{id}", "/training-classes/{classId}/activities/{id}"})
    @AuditLog(action = "CLASS_ACTIVITY_DELETE", object = "#id")
    public ResponseEntity<Void> delete(@PathVariable Long id, @PathVariable(required = false) Long classId) {
        Long targetClassId = classId != null ? classId : classSecurityService.resolveClassIdByActivityId(id);
        classSecurityService.assertCanViewActivities(targetClassId);
        activities.deleteComment(classId, id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/class-activities/export")
    @AuditLog(action = "CLASS_ACTIVITY_EXPORT")
    public void exportFile(@RequestParam(defaultValue = "EXCEL") FileFormat format,
            @RequestParam(required = false) String search, @ModelAttribute ClassActivityFilter filter,
            HttpServletResponse response) throws IOException {
        exportService.export(format, activities.getForExport(search, filter), ClassActivity.class, response);
    }

    @PostMapping("/class-activities/import")
    public void rejectImport() { throw new BadRequestException("Class activity import is not supported"); }
    @ExceptionHandler({MethodArgumentTypeMismatchException.class,
            HttpMessageNotReadableException.class})
    public ResponseEntity<ErrorResponse> invalidParameter(Exception exception) {
        return ResponseEntity.badRequest().body(new ErrorResponse(
                400, "Invalid activity query or request body", LocalDateTime.now()));
    }

    @ExceptionHandler(BindException.class)
    public ResponseEntity<ValidationErrorResponse> invalidFields(
            BindException exception) {
        Map<String, List<String>> errors = new LinkedHashMap<>();
        exception.getBindingResult().getFieldErrors().forEach(error -> errors.computeIfAbsent(error.getField(),
                ignored -> new ArrayList<>()).add(error.getDefaultMessage()));
        return ResponseEntity.badRequest().body(new ValidationErrorResponse(
                "Invalid activity fields", errors));
    }

}
