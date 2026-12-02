package fa.training.courseservice.course_manager.dtos.requests;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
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
public class CalendarDayUpdateRequest {
    Long id;
    Integer dayNo;
    @NotBlank(message = "Day name is required")
    String name;
    LocalDate date;
    DayOfWeek dayOfWeek;
    Boolean isOffDay;
    Boolean isFixedDate;
    Long sourceTopicSessionId;
    @Valid
    @Builder.Default
    List<ScheduledActivityUpdateRequest> activities = new ArrayList<>();
}
