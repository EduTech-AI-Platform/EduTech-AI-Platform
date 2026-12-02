package fa.training.courseservice.course_manager.dtos.requests;

import fa.training.courseservice.base.crud.dto.BaseDTO;
import fa.training.courseservice.base.crud.dto.OnCreate;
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
public class SlotPatternRequest extends BaseDTO {

    @NotBlank(groups = OnCreate.class, message = "Code is required")
    @Size(max = 100, message = "Code must not exceed 100 characters")
    String code;

    @NotBlank(groups = OnCreate.class, message = "Name is required")
    @Size(max = 255, message = "Name must not exceed 255 characters")
    String name;

    /** ID của AcademyBrand. Null = dùng chung toàn hệ thống. */
    Long academyBrandId;

    /** ID của Department / site. Null = không giới hạn phòng ban. */
    Long departmentId;
}
