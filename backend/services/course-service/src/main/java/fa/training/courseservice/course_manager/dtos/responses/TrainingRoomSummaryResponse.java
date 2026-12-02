package fa.training.courseservice.course_manager.dtos.responses;

import lombok.*;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TrainingRoomSummaryResponse {
    Long id;
    String code;
    String name;
    Integer capacity;
    String building;
    Boolean isActive;
    Integer displayOrder;
    String description;
}

