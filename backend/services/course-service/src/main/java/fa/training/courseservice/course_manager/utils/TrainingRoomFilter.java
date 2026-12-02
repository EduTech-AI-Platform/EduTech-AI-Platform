package fa.training.courseservice.course_manager.utils;

import fa.training.courseservice.base.crud.dto.BaseFilter;
import fa.training.courseservice.base.crud.spec.FilterField;
import fa.training.courseservice.base.crud.spec.FilterOperator;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TrainingRoomFilter extends BaseFilter {

    @FilterField(entityField = "code", operator = FilterOperator.LIKE, ignoreCase = true)
    private String code;

    @FilterField(entityField = "name", operator = FilterOperator.LIKE, ignoreCase = true)
    private String name;

    @FilterField(entityField = "building", operator = FilterOperator.LIKE, ignoreCase = true)
    private String building;

    @FilterField(entityField = "isActive", operator = FilterOperator.EQUAL)
    private Boolean isActive;
}

