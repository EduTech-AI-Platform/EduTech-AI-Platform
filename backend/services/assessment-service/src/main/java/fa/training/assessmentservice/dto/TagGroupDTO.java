package fa.training.assessmentservice.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import fa.training.assessmentservice.base.crud.dto.*;
import fa.training.assessmentservice.enums.QuestionEnums.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class TagGroupDTO extends BaseDTO {
    @NotBlank(groups = OnCreate.class)
    @Size(max = 100, groups = {OnCreate.class, OnUpdate.class})
    private String name;
    @NotNull(groups = OnCreate.class)
    private TagCategory category;
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private CatalogStatus status;
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Long lockVersion;
    private Long expectedLockVersion;
}
