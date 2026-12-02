package fa.training.courseservice.course_manager.dtos.responses.dashboard;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class CourseDashboardSummaryResponse {
    Long totalClasses;
    Long ongoingClasses;
    Long draftClasses;
    Long completedClasses;
    Long totalTrainees;
    Long activeTrainees;
    Double graduationRate;
    Long activeTopics;
    Long draftTopics;
    Double attendanceRate;
    Double enrollmentCapacityRate;
}

