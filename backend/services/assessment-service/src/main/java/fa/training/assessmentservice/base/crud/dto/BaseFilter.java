package fa.training.assessmentservice.base.crud.dto;

import fa.training.assessmentservice.base.crud.spec.FilterField;
import fa.training.assessmentservice.base.crud.spec.FilterOperator;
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
    Long createdBy;

    @FilterField(entityField = "updatedBy")
    Long updatedBy;
}

