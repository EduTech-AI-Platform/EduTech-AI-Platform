package fa.training.userservice.system.menu.module;

import fa.training.userservice.base.crud.dto.BaseDTO;
import com.fasterxml.jackson.annotation.JsonAlias;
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
public class ModuleDTO extends BaseDTO {

    @NotNull(message = "Module group id is required")
    Long moduleGroupId;

    @NotBlank(message = "Title is required")
    @Size(max = 100)
    String title;

    @Size(max = 500)
    String url;

    @Size(max = 50)
    String icon;

    @Size(max = 500)
    String description;

    Integer displayOrder;

    @JsonAlias("requiredPermission")
    String requiredPermissionCode;
}