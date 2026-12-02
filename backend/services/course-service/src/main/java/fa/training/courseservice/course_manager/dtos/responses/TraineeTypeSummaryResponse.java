package fa.training.courseservice.course_manager.dtos.responses;

import lombok.*;
import lombok.Getter;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TraineeTypeSummaryResponse {
    Long id;
    String code;
    String name;
    Boolean isActive;
}
