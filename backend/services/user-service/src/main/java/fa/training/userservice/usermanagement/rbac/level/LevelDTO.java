package fa.training.userservice.usermanagement.rbac.level;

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
public class LevelDTO extends BaseDTO {
    @NotBlank(groups = OnCreate.class)
    @Size(max = 50)
    String code;
    @NotBlank(groups = OnCreate.class)
    @Size(max = 120)
    String name;
    @NotBlank(groups = OnCreate.class)
    @Size(max = 50)
    String type;
    @Size(max = 255)
    String description;
}
