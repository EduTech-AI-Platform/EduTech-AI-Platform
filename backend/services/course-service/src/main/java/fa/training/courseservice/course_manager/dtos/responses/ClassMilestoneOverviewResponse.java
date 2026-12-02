package fa.training.courseservice.course_manager.dtos.responses;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * Response cho màn hình Tab Budget & Operation Info (S055/S056).
 * Bao gồm thông tin vận hành lớp học (Operating Info) và cấu hình Milestone (Milestone Configuration).
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ClassMilestoneOverviewResponse {
    Long classId;
    String classCode;
    String className;
    String classStatus;

    // Operating Info
    LocalDate actualStartDate;
    LocalDate actualEndDate;
    LocalDate earlyGraduatedDate;

    // GPA Calculation weights
    @Builder.Default
    Double topicMarkWeight = 70.0;
    @Builder.Default
    Double disciplinePointWeight = 30.0;
    @Builder.Default
    Double bonusPointWeight = 10.0;
    @Builder.Default
    Double penaltyPointWeight = 20.0;

    @Builder.Default
    Boolean hasNoAllocationNeeds = false;

    // Milestone Configuration
    Integer totalWeightedNumber;

    @Builder.Default
    List<ClassMilestoneResponse> milestones = new ArrayList<>();

    Boolean hasActiveCalendar;
    String calendarVersionName;
}
