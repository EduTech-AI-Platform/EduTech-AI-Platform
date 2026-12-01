package fa.training.assessmentservice.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import fa.training.assessmentservice.base.crud.dto.*;
import fa.training.assessmentservice.enums.QuestionEnums.CatalogStatus;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;
import java.util.UUID;

@Getter
@Setter
public class TagDTO extends BaseDTO {
    @NotNull(groups = OnCreate.class)
    private UUID groupId;
    @NotBlank(groups = OnCreate.class)
    @Size(min = 2, max = 50, groups = {OnCreate.class, OnUpdate.class})
    private String name;
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private String groupName;
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private CatalogStatus status;
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Long lockVersion;
    private Long expectedLockVersion;
}
