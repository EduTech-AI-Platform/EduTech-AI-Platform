package fa.training.userservice.usermanagement.rbac.category;

import fa.training.userservice.base.crud.dto.BaseFilter;
import fa.training.userservice.base.crud.spec.FilterField;
import fa.training.userservice.base.crud.spec.FilterOperator;
import lombok.Builder;

@Builder
public class SkillCategoryFilter extends BaseFilter {

        @FilterField(entityField = "name", operator = FilterOperator.LIKE)
        String name;
}