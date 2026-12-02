package fa.training.userservice.usermanagement.rbac.skill;

import fa.training.userservice.base.crud.dto.BaseFilter;
import fa.training.userservice.base.crud.spec.FilterField;
import fa.training.userservice.base.crud.spec.FilterOperator;
import lombok.Builder;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Builder
public class SkillFilter extends BaseFilter {

        @FilterField(entityField = "code", operator = FilterOperator.LIKE)
        String code;

        @FilterField(entityField = "category.id", operator = FilterOperator.EQUAL)
        Long categoryId;

        @FilterField(entityField = "name", operator = FilterOperator.LIKE)
        String name;

        @FilterField(entityField = "isActive", operator = FilterOperator.EQUAL)
        Boolean isActive;
}