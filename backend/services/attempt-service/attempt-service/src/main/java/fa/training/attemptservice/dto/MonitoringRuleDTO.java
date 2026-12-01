package fa.training.attemptservice.dto;

import com.fasterxml.jackson.databind.JsonNode;
import fa.training.attemptservice.base.crud.dto.BaseDTO;
import fa.training.attemptservice.enums.AnomalyType;
import fa.training.attemptservice.base.crud.dto.OnCreate;
import fa.training.attemptservice.base.crud.dto.OnUpdate;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class MonitoringRuleDTO extends BaseDTO {

    @NotNull(groups = {OnCreate.class, OnUpdate.class})
    AnomalyType anomalyType;

    @NotNull(groups = {OnCreate.class, OnUpdate.class})
    Boolean enabled;

    JsonNode parameters;

    public MonitoringRuleDTO() {
    }
}
