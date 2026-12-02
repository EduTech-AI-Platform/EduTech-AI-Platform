package fa.training.courseservice.course_manager.utils;

import fa.training.courseservice.base.crud.dto.BaseFilter;
import fa.training.courseservice.base.crud.spec.*;
import fa.training.courseservice.course_manager.enums.ClassActivityAction;
import fa.training.courseservice.course_manager.enums.ClassActivityType;
import lombok.*;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;

@Getter @Setter
public class ClassActivityFilter extends BaseFilter {
    @FilterField(entityField = "type", operator = FilterOperator.IN)
    private List<ClassActivityType> types;
    @FilterField(entityField = "trainingClass.id")
    private Long trainingClassId;
    @FilterField(operator = FilterOperator.IN)
    private List<ClassActivityAction> action;
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
    @FilterField(entityField = "createdAt", operator = FilterOperator.GREATER_OR_EQUAL)
    private LocalDateTime createdFrom;
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
    @FilterField(entityField = "createdAt", operator = FilterOperator.LESS_THAN)
    private LocalDateTime createdBefore;
}
