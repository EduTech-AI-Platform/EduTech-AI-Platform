package fa.training.courseservice.course_manager.dtos.responses;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class CalendarDayResponse {
    Long id;
    Integer dayNo;
    String name;
    LocalDate date;
    DayOfWeek dayOfWeek;
    Boolean isOffDay;
    Boolean isFixedDate;
    Long sourceTopicSessionId;
    @Builder.Default
    List<ScheduledActivityResponse> scheduledActivities = new ArrayList<>();
}
