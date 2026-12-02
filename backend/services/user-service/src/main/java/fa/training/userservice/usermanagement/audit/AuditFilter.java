package fa.training.userservice.usermanagement.audit;

import fa.training.userservice.base.crud.dto.BaseFilter;
import fa.training.userservice.base.crud.spec.FilterField;
import fa.training.userservice.base.crud.spec.FilterOperator;
import lombok.*;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuditFilter extends BaseFilter {

    @FilterField(entityField = "module", operator = FilterOperator.EQUAL)
    String module;

    @FilterField(entityField = "module", operator = FilterOperator.IN)
    List<String> modules;

    @FilterField(entityField = "actor", operator = FilterOperator.LIKE, ignoreCase = true)
    String actor;

    @FilterField(entityField = "actor", operator = FilterOperator.IN)
    List<String> actors;

    @FilterField(entityField = "createdBy", operator = FilterOperator.EQUAL)
    Long userId;

    @FilterField(entityField = "action", operator = FilterOperator.LIKE, ignoreCase = true)
    String action;

    @FilterField(entityField = "object", operator = FilterOperator.LIKE, ignoreCase = true)
    String object;

    @FilterField(entityField = "result", operator = FilterOperator.EQUAL)
    String result;

    @FilterField(entityField = "beforeState", operator = FilterOperator.LIKE, ignoreCase = true)
    String beforeState;

    @FilterField(entityField = "afterState", operator = FilterOperator.LIKE, ignoreCase = true)
    String afterState;

    @FilterField(entityField = "createdAt", operator = FilterOperator.GREATER_OR_EQUAL)
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
    LocalDateTime fromTime;

    @FilterField(entityField = "createdAt", operator = FilterOperator.LESS_OR_EQUAL)
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
    LocalDateTime toTime;

    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    LocalDate date;

    Integer hour;

    Integer startHour;

    Integer endHour;
}
