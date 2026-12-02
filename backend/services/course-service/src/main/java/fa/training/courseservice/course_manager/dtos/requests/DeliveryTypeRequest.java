package fa.training.courseservice.course_manager.dtos.requests;

import fa.training.courseservice.base.crud.dto.BaseDTO;
import fa.training.courseservice.base.crud.dto.OnCreate;
import fa.training.courseservice.base.crud.dto.OnUpdate;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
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
public class DeliveryTypeRequest extends BaseDTO {

    @NotBlank(groups = OnCreate.class, message = "Delivery type code is required")
    @Size(max = 50, groups = {OnCreate.class, OnUpdate.class},
            message = "Code must not exceed 50 characters")
    String code;

    @NotBlank(groups = OnCreate.class, message = "Delivery type name is required")
    @Size(max = 255, groups = {OnCreate.class, OnUpdate.class},
            message = "Name must not exceed 255 characters")
    String name;

    String description;
}
