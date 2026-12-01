package fa.training.assessmentservice.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import fa.training.assessmentservice.base.crud.dto.*;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.enums.QuestionBankStatus;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;
import java.util.Set;
import java.util.UUID;

@Getter
@Setter
public class QuestionBankDTO extends BaseDTO {
    @NotBlank(groups = OnCreate.class)
    @Size(max = 200, groups = {OnCreate.class, OnUpdate.class})
    private String name;
    @Size(max = 2000, groups = {OnCreate.class, OnUpdate.class})
    private String description;
    private QuestionType questionType;
    private Set<UUID> tagIds;
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Long questionCount;
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private QuestionBankStatus status;
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Long lockVersion;
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private boolean shared;
    private Long expectedLockVersion;
}
