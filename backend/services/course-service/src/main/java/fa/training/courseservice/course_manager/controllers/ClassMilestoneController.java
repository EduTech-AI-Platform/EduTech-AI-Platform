package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.course_manager.dtos.requests.ClassMilestonesUpdateRequest;
import fa.training.courseservice.course_manager.dtos.requests.ClassOperatingInfoUpdateRequest;
import fa.training.courseservice.course_manager.dtos.responses.ClassMilestoneOverviewResponse;
import fa.training.courseservice.course_manager.services.milestone.MilestoneSyncService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/training-classes/{classId}")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Class Milestone & Operation", description = "APIs for managing class operating information and milestones (Budget & Operation Info tab)")
public class ClassMilestoneController {

    MilestoneSyncService milestoneSyncService;

    @GetMapping("/milestones")
    @Operation(summary = "Get Operating Info and Milestones configuration for Budget & Operation Info tab")
    @PreAuthorize("hasAnyAuthority('CLASS_READ', 'CALENDAR_READ', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<ClassMilestoneOverviewResponse> getMilestonesOverview(@PathVariable Long classId) {
        return ResponseEntity.ok(milestoneSyncService.getMilestonesOverview(classId));
    }

    @PostMapping("/milestones/preview")
    @Operation(summary = "Preview domino recalculation when changing milestone topic dates without persisting to DB")
    @PreAuthorize("hasAnyAuthority('CLASS_READ', 'CALENDAR_READ', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<ClassMilestoneOverviewResponse> previewMilestones(
            @PathVariable Long classId,
            @Valid @RequestBody ClassMilestonesUpdateRequest request) {
        return ResponseEntity.ok(milestoneSyncService.previewMilestones(classId, request.getMilestones()));
    }

    @PutMapping("/milestones")
    @Operation(summary = "Save and update class milestones configuration, synchronizing with active calendar and trainees")
    @PreAuthorize("hasAnyAuthority('CLASS_UPDATE', 'CALENDAR_UPDATE', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<ClassMilestoneOverviewResponse> updateMilestones(
            @PathVariable Long classId,
            @Valid @RequestBody ClassMilestonesUpdateRequest request) {
        return ResponseEntity.ok(milestoneSyncService.updateMilestones(classId, request.getMilestones()));
    }

    @PutMapping("/operating-info")
    @Operation(summary = "Update operating info (actual end date, early graduated date, GPA weights, allocation needs)")
    @PreAuthorize("hasAnyAuthority('CLASS_UPDATE', 'CALENDAR_UPDATE', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<ClassMilestoneOverviewResponse> updateOperatingInfo(
            @PathVariable Long classId,
            @Valid @RequestBody ClassOperatingInfoUpdateRequest request) {
        return ResponseEntity.ok(milestoneSyncService.updateOperatingInfo(classId, request));
    }
}
