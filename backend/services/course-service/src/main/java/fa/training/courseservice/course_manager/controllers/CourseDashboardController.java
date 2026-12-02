package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.course_manager.dtos.responses.dashboard.*;
import fa.training.courseservice.course_manager.services.dashboard.CourseDashboardService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/course-dashboard")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Course Dashboard", description = "Course Management dashboard statistics and analytics")
@SecurityRequirement(name = "Bearer Authentication")
public class CourseDashboardController {

    CourseDashboardService courseDashboardService;

    @GetMapping("/summary")
    @Operation(summary = "Get course dashboard summary KPIs", description = "Retrieve core KPIs for classes, trainees, topics, graduation rate, and attendance")
    public ResponseEntity<CourseDashboardSummaryResponse> getSummary(
            @RequestParam(required = false) Long brandId,
            @RequestParam(required = false) Long technicalGroupId,
            @RequestParam(required = false) Integer year
    ) {
        CourseDashboardSummaryResponse response = courseDashboardService.getSummary(brandId, technicalGroupId, year);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/class-analytics")
    @Operation(summary = "Get class and operations analytics", description = "Retrieve class distributions by status, technical group, brand, format, and monthly trends")
    public ResponseEntity<ClassAnalyticsResponse> getClassAnalytics(
            @RequestParam(required = false) Long brandId,
            @RequestParam(required = false) Long technicalGroupId,
            @RequestParam(required = false) Integer year
    ) {
        ClassAnalyticsResponse response = courseDashboardService.getClassAnalytics(brandId, technicalGroupId, year);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/curriculum-analytics")
    @Operation(summary = "Get curriculum and syllabus analytics", description = "Retrieve time allocations by delivery type, topic status by skill, and assessment weight averages")
    public ResponseEntity<CurriculumAnalyticsResponse> getCurriculumAnalytics(
            @RequestParam(required = false) Long technicalGroupId
    ) {
        CurriculumAnalyticsResponse response = courseDashboardService.getCurriculumAnalytics(technicalGroupId);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/trainee-analytics")
    @Operation(summary = "Get trainee and attendance analytics", description = "Retrieve trainee outcome breakdown (Passed/Failed/Dropout), attendance statistics, and class capacity fill rates")
    public ResponseEntity<TraineeAnalyticsResponse> getTraineeAnalytics(
            @RequestParam(required = false) Long brandId,
            @RequestParam(required = false) Long technicalGroupId,
            @RequestParam(required = false) Long classId,
            @RequestParam(required = false) Integer year
    ) {
        TraineeAnalyticsResponse response = courseDashboardService.getTraineeAnalytics(brandId, technicalGroupId, classId, year);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/alerts-and-upcoming")
    @Operation(summary = "Get upcoming classes and operational risk alerts", description = "Retrieve upcoming classes scheduled in the near future and classes at risk of low attendance or high dropouts")
    public ResponseEntity<AlertsAndUpcomingResponse> getAlertsAndUpcoming(
            @RequestParam(required = false) Long brandId,
            @RequestParam(required = false, defaultValue = "5") Integer limit
    ) {
        AlertsAndUpcomingResponse response = courseDashboardService.getAlertsAndUpcoming(brandId, limit);
        return ResponseEntity.ok(response);
    }
}

