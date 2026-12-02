package fa.training.courseservice.course_manager.dtos.requests;

import fa.training.courseservice.base.crud.dto.BaseDTO;
import fa.training.courseservice.base.crud.dto.OnCreate;
import jakarta.validation.constraints.NotNull;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.DayOfWeek;
import java.time.LocalTime;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class SlotSectionRequest extends BaseDTO {

    @NotNull(groups = OnCreate.class, message = "SlotPattern is required")
    Long slotPatternId;

    @NotNull(groups = OnCreate.class, message = "Day of week is required")
    DayOfWeek dayOfWeek;

    @NotNull(groups = OnCreate.class, message = "Section number is required")
    Integer sectionNo;

    @NotNull(groups = OnCreate.class, message = "Start time is required")
    LocalTime startTime;

    @NotNull(groups = OnCreate.class, message = "End time is required")
    LocalTime endTime;
}
