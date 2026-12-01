package fa.training.assessmentservice.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import fa.training.assessmentservice.base.crud.dto.BaseDTO;
import fa.training.assessmentservice.base.crud.dto.OnCreate;
import fa.training.assessmentservice.base.crud.dto.OnUpdate;
import fa.training.assessmentservice.dto.request.PolicyRuleRequest;
import fa.training.assessmentservice.dto.response.PolicyVersionResponse;
import fa.training.assessmentservice.enums.PolicyOwnerScope;
import fa.training.assessmentservice.enums.PolicyStatus;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import jakarta.validation.Valid;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.util.UUID;
import java.util.List;

import static com.fasterxml.jackson.annotation.JsonProperty.Access.READ_ONLY;
import static com.fasterxml.jackson.annotation.JsonProperty.Access.WRITE_ONLY;

@Getter
@Setter
@NoArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ExamPolicyDTO extends BaseDTO {

    @NotNull(groups = OnCreate.class, message = "Tenant ID is required")
    @Schema(description = "Temporary tenant input before user integration")
    Long tenantId;

    @NotBlank(groups = {OnCreate.class, OnUpdate.class}, message = "Policy name is required")
    @Size(groups = {OnCreate.class, OnUpdate.class}, max = 255,
            message = "Policy name must not exceed 255 characters")
    String name;

    @Size(groups = {OnCreate.class, OnUpdate.class}, max = 500,
            message = "Description must not exceed 500 characters")
    String description;

    @NotNull(groups = OnCreate.class, message = "Owner scope is required")
    PolicyOwnerScope ownerScope;

    @JsonProperty(access = WRITE_ONLY)
    @NotNull(groups = OnCreate.class, message = "Rules are required; use an empty list for no rules")
    List<@NotNull @Valid PolicyRuleRequest> rules;

    @JsonProperty(access = READ_ONLY)
    @Schema(accessMode = Schema.AccessMode.READ_ONLY)
    PolicyVersionResponse configuration;

    @JsonProperty(access = READ_ONLY)
    @Schema(accessMode = Schema.AccessMode.READ_ONLY)
    PolicyStatus status;

    @JsonProperty(access = READ_ONLY)
    @Schema(accessMode = Schema.AccessMode.READ_ONLY)
    int version;

    @JsonProperty(access = WRITE_ONLY)
    @Schema(accessMode = Schema.AccessMode.WRITE_ONLY)
    @NotNull(groups = OnUpdate.class, message = "Expected version is required")
    @PositiveOrZero(groups = OnUpdate.class, message = "Expected version must not be negative")
    Integer expectedVersion;

    @JsonProperty(access = WRITE_ONLY)
    boolean allowDuplicate;
}
