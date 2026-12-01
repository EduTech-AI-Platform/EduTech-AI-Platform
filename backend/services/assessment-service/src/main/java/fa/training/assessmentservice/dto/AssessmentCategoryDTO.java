package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.base.crud.dto.BaseDTO;
import fa.training.assessmentservice.base.crud.dto.OnCreate;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@NoArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class AssessmentCategoryDTO extends BaseDTO {

    @NotBlank(groups = OnCreate.class, message = "Code is required")
    @Size(groups = OnCreate.class, max = 100, message = "Code must not exceed 100 characters")
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "ASSIGNMENT")
    String code;

    @NotBlank(groups = OnCreate.class, message = "Name is required")
    @Size(groups = OnCreate.class, max = 100, message = "Name must not exceed 100 characters")
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "Assignment for Java")
    String name;

    @Size(groups = OnCreate.class, max = 500, message = "Description must not exceed 500 characters")
    @Schema(example = "Assignment for Fresher Java with 60 minutes")
    String description;
}
