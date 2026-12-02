package fa.training.courseservice.course_manager.utils;

import fa.training.courseservice.base.crud.dto.BaseFilter;
import fa.training.courseservice.base.crud.spec.FilterField;
import fa.training.courseservice.base.crud.spec.FilterOperator;
import lombok.Builder;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Builder
public class TraineeTypeFilter extends BaseFilter {

    @FilterField(entityField = "code", operator = FilterOperator.LIKE)
    private String code;
}
