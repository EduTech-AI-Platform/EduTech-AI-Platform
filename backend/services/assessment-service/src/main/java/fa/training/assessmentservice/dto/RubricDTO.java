package fa.training.assessmentservice.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import fa.training.assessmentservice.base.crud.dto.BaseDTO;
import fa.training.assessmentservice.base.crud.dto.OnCreate;
import fa.training.assessmentservice.base.crud.dto.OnUpdate;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;


@Getter
@Setter
public class RubricDTO extends BaseDTO {

    @NotNull(groups = OnCreate.class, message = "Tenant ID is required")
    private Long tenantId;

    @NotBlank(groups = {OnCreate.class, OnUpdate.class}, message = "Title is required")
    @Size(groups = {OnCreate.class, OnUpdate.class}, max = 255, message = "Title must not exceed 255 characters")
    private String title;

    @Size(groups = {OnCreate.class, OnUpdate.class}, max = 2000, message = "Description must not exceed 2000 characters")
    private String description;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private LocalDateTime deletedAt;

    // Nội dung từng tiêu chí được gửi cùng request tạo/cập nhật Rubric.
    // @Valid kiểm tra name/description của từng phần tử.
    @Valid
    private List<@NotNull(groups = {OnCreate.class, OnUpdate.class}, message = "Criterion must not be null") RubricCriterionDTO> criteria;
}
