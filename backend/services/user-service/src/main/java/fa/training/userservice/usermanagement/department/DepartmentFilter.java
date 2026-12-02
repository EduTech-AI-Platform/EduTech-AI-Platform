package fa.training.userservice.usermanagement.department;

import fa.training.userservice.base.crud.dto.BaseFilter;
import fa.training.userservice.base.crud.spec.FilterField;
import fa.training.userservice.base.crud.spec.FilterOperator;
import lombok.*;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DepartmentFilter extends BaseFilter {

    @FilterField(entityField = "code", operator = FilterOperator.LIKE)
    String code;

    @FilterField(entityField = "name", operator = FilterOperator.LIKE)
    String name;

    @FilterField(entityField = "description", operator = FilterOperator.LIKE)
    String description;

    // Used by the Location & Department page: the left panel picks the location.
    @FilterField(entityField = "location.id", operator = FilterOperator.EQUAL)
    Long locationId;

    @FilterField(entityField = "parentDepartment.id", operator = FilterOperator.EQUAL)
    Long parentDepartmentId;
}
