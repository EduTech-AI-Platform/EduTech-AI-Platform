package fa.training.userservice.usermanagement.location;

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
public class LocationDTO extends BaseDTO {

    @NotBlank(groups = OnCreate.class, message = "Location code is required")
    @Size(max = 100, message = "Location code must not exceed 100 characters")
    String locationCode;

    @NotBlank(groups = OnCreate.class, message = "Location name is required")
    @Size(max = 255, message = "Location name must not exceed 255 characters")
    String locationName;

    @Size(max = 255, message = "Address must not exceed 255 characters")
    String address;
}
