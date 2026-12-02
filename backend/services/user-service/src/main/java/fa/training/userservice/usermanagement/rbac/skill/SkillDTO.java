package fa.training.userservice.usermanagement.rbac.skill;

import fa.training.userservice.base.crud.dto.BaseDTO;
import fa.training.userservice.base.crud.dto.OnCreate;
import com.fasterxml.jackson.annotation.JsonProperty;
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
public class SkillDTO extends BaseDTO {

    @NotBlank(groups = OnCreate.class, message = "Skill code is required")
    @Size(max = 50, message = "Code must not exceed 50 characters")
    String code;

    @NotBlank(groups = OnCreate.class, message = "Skill name is required")
    @Size(max = 100, message = "Name must not exceed 100 characters")
    String name;

    @NotNull(message = "Skill category is required")
    Long categoryId;
    String categoryName;
}