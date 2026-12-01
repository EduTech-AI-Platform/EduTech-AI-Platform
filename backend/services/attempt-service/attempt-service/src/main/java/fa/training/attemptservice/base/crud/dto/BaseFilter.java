package fa.training.attemptservice.base.crud.dto;

import fa.training.attemptservice.base.crud.spec.FilterField;
import fa.training.attemptservice.base.crud.spec.FilterOperator;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Getter
@Setter
public abstract class BaseFilter {

    @FilterField(entityField = "id", operator = FilterOperator.IN)
    List<UUID> ids;

    @FilterField(entityField = "isActive")
    Boolean isActive;

    @FilterField(entityField = "createdAt", operator = FilterOperator.BETWEEN)
    List<LocalDateTime> createdRange;

    @FilterField(entityField = "updatedAt", operator = FilterOperator.BETWEEN)
    List<LocalDateTime> updatedRange;

    @FilterField(entityField = "createdBy")
    UUID createdBy;

    @FilterField(entityField = "updatedBy")
    UUID updatedBy;
}

