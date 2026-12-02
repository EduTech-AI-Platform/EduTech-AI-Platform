package fa.training.courseservice.course_manager.dtos.requests;

import fa.training.courseservice.base.crud.dto.BaseDTO;
import fa.training.courseservice.base.crud.dto.OnCreate;
import fa.training.courseservice.base.crud.dto.OnUpdate;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.*;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TrainingRoomRequest extends BaseDTO {

    @NotBlank(groups = OnCreate.class, message = "Room code is required")
    @Size(max = 50, groups = {OnCreate.class, OnUpdate.class}, message = "Code must not exceed 50 characters")
    String code;

    @NotBlank(groups = OnCreate.class, message = "Room name is required")
    @Size(max = 255, groups = {OnCreate.class, OnUpdate.class}, message = "Name must not exceed 255 characters")
    String name;

    Integer capacity;

    String building;

    @Builder.Default
    Boolean isActive = true;

    @Builder.Default
    Integer displayOrder = 0;

    String description;
}

