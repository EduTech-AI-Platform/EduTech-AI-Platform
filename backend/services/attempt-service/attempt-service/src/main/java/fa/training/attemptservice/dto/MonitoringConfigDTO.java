package fa.training.attemptservice.dto;
import com.fasterxml.jackson.annotation.JsonProperty;
import fa.training.attemptservice.base.crud.dto.BaseDTO;
import fa.training.attemptservice.base.crud.dto.OnCreate;
import fa.training.attemptservice.base.crud.dto.OnUpdate;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Getter
@Setter
public class MonitoringConfigDTO extends BaseDTO {

    @NotNull(groups = {OnCreate.class, OnUpdate.class})
    UUID assessmentId;

    @NotNull(groups = {OnCreate.class, OnUpdate.class})
    @JsonProperty("enabled")
    Boolean enabled;

    @NotNull(groups = {OnCreate.class, OnUpdate.class})
    @JsonProperty("reviewEnabled")
    Boolean reviewEnabled;

    String noticeContent;

    UUID responsibleUserId;

    @Min(value = 1, groups = {OnCreate.class, OnUpdate.class})
    Integer reviewTimeLimitMinutes;

    List<@Valid MonitoringRuleDTO> rules = new ArrayList<>();

    List<@Valid MonitoringScopeGrantDTO> permissions = new ArrayList<>();

    public MonitoringConfigDTO() {
    }
}
