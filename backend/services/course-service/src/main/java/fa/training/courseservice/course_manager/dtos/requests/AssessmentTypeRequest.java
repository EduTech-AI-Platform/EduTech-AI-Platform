package fa.training.courseservice.course_manager.dtos.requests;

import fa.training.courseservice.base.crud.dto.BaseDTO;
import fa.training.courseservice.base.crud.dto.OnCreate;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class AssessmentTypeRequest extends BaseDTO {

    @NotBlank(groups = OnCreate.class, message = "Code is required")
    @Size(max = 50, message = "Code must not exceed 50 characters")
    String code;

    @NotBlank(groups = OnCreate.class, message = "Name is required")
    @Size(max = 255, message = "Name must not exceed 255 characters")
    String name;

    @NotNull(groups = OnCreate.class, message = "Display order is required")
    Integer displayOrder;
}
