package fa.training.userservice.system.menu.module;

import fa.training.userservice.base.crud.dto.BaseFilter;
import fa.training.userservice.base.crud.spec.FilterField;
import fa.training.userservice.base.crud.spec.FilterOperator;
import lombok.Builder;

@Builder
public class ModuleFilter extends BaseFilter {

        @FilterField(entityField = "moduleGroup.id")
        Long moduleGroupId;

        @FilterField(entityField = "title", operator = FilterOperator.LIKE)
        String title;
}