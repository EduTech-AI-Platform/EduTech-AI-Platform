package fa.training.assessmentservice.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import fa.training.assessmentservice.base.crud.dto.BaseDTO;
import fa.training.assessmentservice.base.crud.dto.OnCreate;
import fa.training.assessmentservice.base.crud.dto.OnUpdate;
import fa.training.assessmentservice.enums.AssessmentStatus;
import fa.training.assessmentservice.enums.AssessmentType;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.util.List;
import java.util.UUID;

import static com.fasterxml.jackson.annotation.JsonProperty.Access.READ_ONLY;

@Getter
@Setter
public class AssessmentDTO extends BaseDTO {

    @NotNull(groups = OnCreate.class, message = "Tenant ID is required")
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED)
    Long tenantId;

    @NotBlank(groups = OnCreate.class, message = "Title is required")
    @Size(groups = {OnCreate.class, OnUpdate.class}, max = 100, message = "Title must not exceed 100 characters")
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "Assignment for Java")
    String title;

    @Size(groups = {OnCreate.class, OnUpdate.class}, max = 1000, message = "Description must not exceed 1000 characters")
    @Schema(example = "Multiple choose from lesson 1 to lesson 5")
    String description;

    @NotNull(groups = OnCreate.class, message = "Category is required")
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "Id of category that created before")
    UUID categoryId;

    @JsonProperty(access = READ_ONLY)
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "Assignment for Java")
    String categoryName;

    @Schema(example = "QUIZ", description = "Compatibility summary; MIXED when multiple contentTypes are selected")
    AssessmentType type;

    @Size(min = 1, groups = {OnCreate.class, OnUpdate.class}, message = "At least one content type is required")
    List<AssessmentType> contentTypes;

    @JsonProperty(access = READ_ONLY)
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "PUBLISHED")
    AssessmentStatus status;

    @NotNull(groups = OnCreate.class, message = "Duration is required")
    @Min(groups = {OnCreate.class, OnUpdate.class}, value = 1, message = "Duration must be at least 1 minute")
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "60")
    Integer durationMinutes;

    @NotNull(groups = OnCreate.class, message = "Max attempts is required")
    @Min(groups = {OnCreate.class, OnUpdate.class}, value = 1, message = "Max attempts must be at least 1")
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "1")
    Integer maxAttempts;

    @Min(value = 1, groups = {OnCreate.class, OnUpdate.class})
    @Max(value = 100, groups = {OnCreate.class, OnUpdate.class}, message = "Question count must not exceed 100")
    Integer questionCount;

    @Min(value = 0, groups = {OnCreate.class, OnUpdate.class})
    Integer easyCount;

    @Min(value = 0, groups = {OnCreate.class, OnUpdate.class})
    Integer mediumCount;

    @Min(value = 0, groups = {OnCreate.class, OnUpdate.class})
    Integer hardCount;

    @Valid
    List<AssessmentBankDTO> banks;

    @JsonProperty(access = READ_ONLY)
    UUID seriesId;

    @JsonProperty(access = READ_ONLY)
    Integer versionNumber;
}
