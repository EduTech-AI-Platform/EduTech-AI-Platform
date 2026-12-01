package fa.training.assessmentservice.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.math.BigDecimal;
import java.util.UUID;
import fa.training.assessmentservice.base.crud.dto.OnCreate;
import fa.training.assessmentservice.base.crud.dto.OnUpdate;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class RubricCriterionDTO {

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private UUID criterionId;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Integer displayOrder;

    // Tổng maxScore của các tiêu chí trong một version phải bằng 10.
    private BigDecimal maxScore;

    @NotBlank(groups = {OnCreate.class, OnUpdate.class}, message = "Criterion name is required")
    @Size(groups = {OnCreate.class, OnUpdate.class}, max = 255, message = "Criterion name must not exceed 255 characters")
    private String name;

    @Size(groups = {OnCreate.class, OnUpdate.class}, max = 2000, message = "Criterion description must not exceed 2000 characters")
    private String description;
}
