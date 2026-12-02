package fa.training.userservice.usermanagement.audit;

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
public class AuditDTO extends BaseDTO {

    @Size(max = 50, message = "Module must not exceed 50 characters")
    String module;

    @NotBlank(groups = OnCreate.class, message = "Actor is required")
    @Size(max = 100, message = "Actor must not exceed 100 characters")
    String actor;

    @NotBlank(groups = OnCreate.class, message = "Action is required")
    @Size(max = 100, message = "Action must not exceed 100 characters")
    String action;

    @NotBlank(groups = OnCreate.class, message = "Object is required")
    @Size(max = 255, message = "Object must not exceed 255 characters")
    String object;

    @NotBlank(groups = OnCreate.class, message = "Result is required")
    @Size(max = 50, message = "Result must not exceed 50 characters")
    String result;

    String beforeState;

    String afterState;

    String description;

    @Size(max = 50, message = "IP Address must not exceed 50 characters")
    String ipAddress;
}
