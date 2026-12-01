package fa.training.attemptservice.dto;

import fa.training.attemptservice.base.crud.dto.BaseDTO;
import fa.training.attemptservice.enums.MonitoringPermission;
import fa.training.attemptservice.base.crud.dto.OnCreate;
import fa.training.attemptservice.base.crud.dto.OnUpdate;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

import java.util.UUID;


@Getter
@Setter
public class MonitoringScopeGrantDTO extends BaseDTO {

    UUID userId;

    @NotNull(groups = {OnCreate.class, OnUpdate.class})
    MonitoringPermission permission;

    public MonitoringScopeGrantDTO() {
    }
}
