package fa.training.courseservice.course_manager.dtos.responses;

import fa.training.courseservice.course_manager.enums.CalendarBlockType;
import fa.training.courseservice.course_manager.enums.CalendarStatus;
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

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class CalendarOverviewChartResponse {
    Long versionId;
    String calendarName;
    CalendarStatus status;
    LocalDate classStartDate;
    LocalDate actualLearningStartDate;
    LocalDate startDate;
    LocalDate endDate;
    @Builder.Default
    List<CalendarOverviewItemResponse> items = new ArrayList<>();

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @FieldDefaults(level = AccessLevel.PRIVATE)
    public static class CalendarOverviewItemResponse {
        Long blockId;
        String title;
        CalendarBlockType blockType;
        Integer sequenceNo;
        LocalDate startDate;
        LocalDate endDate;
        Integer durationDays;
        @Builder.Default
        List<String> trainerNames = new ArrayList<>();
    }
}
