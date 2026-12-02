package fa.training.userservice.usermanagement.department;

import fa.training.userservice.base.crud.dto.BaseDTO;
import fa.training.userservice.base.crud.dto.OnCreate;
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
public class DepartmentDTO extends BaseDTO {

    @NotBlank(groups = OnCreate.class, message = "Department code is required")
    @Size(max = 100, message = "Code must not exceed 100 characters")
    String code;

    @NotBlank(groups = OnCreate.class, message = "Department name is required")
    @Size(max = 255, message = "Name must not exceed 255 characters")
    String name;

    @Size(max = 1000, message = "Description must not exceed 1000 characters")
    String description;

    Long locationId;
    String locationName;

    Long parentDepartmentId;
    String parentDepartmentName;

    Integer userCount;

    /** Distinct users in this department and all of its sub-departments. Filled on list responses. */
    Integer totalUserCount;
}
