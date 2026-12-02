package fa.training.courseservice.course_manager.services.dashboard;

import fa.training.courseservice.course_manager.dtos.responses.dashboard.AlertsAndUpcomingResponse;
import fa.training.courseservice.course_manager.dtos.responses.dashboard.ClassAnalyticsResponse;
import fa.training.courseservice.course_manager.dtos.responses.dashboard.CourseDashboardSummaryResponse;
import fa.training.courseservice.course_manager.dtos.responses.dashboard.CurriculumAnalyticsResponse;
import fa.training.courseservice.course_manager.dtos.responses.dashboard.TraineeAnalyticsResponse;

public interface CourseDashboardService {

    CourseDashboardSummaryResponse getSummary(Long brandId, Long technicalGroupId, Integer year);

    ClassAnalyticsResponse getClassAnalytics(Long brandId, Long technicalGroupId, Integer year);

    CurriculumAnalyticsResponse getCurriculumAnalytics(Long technicalGroupId);

    TraineeAnalyticsResponse getTraineeAnalytics(Long brandId, Long technicalGroupId, Long classId, Integer year);

    AlertsAndUpcomingResponse getAlertsAndUpcoming(Long brandId, Integer limit);
}

