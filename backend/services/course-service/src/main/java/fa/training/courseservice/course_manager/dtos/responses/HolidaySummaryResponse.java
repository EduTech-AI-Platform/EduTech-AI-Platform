package fa.training.courseservice.course_manager.dtos.responses;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.LocalDate;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class HolidaySummaryResponse {
    Long id;
    LocalDate date;
    String name;
    Long academyBrandId;
    String academyBrandCode;
    String academyBrandName;
    Boolean isActive;
}
