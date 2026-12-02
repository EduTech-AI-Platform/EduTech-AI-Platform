package fa.training.userservice.usermanagement.rbac.permission;

import fa.training.userservice.base.crud.dto.BaseFilter;
import fa.training.userservice.base.crud.spec.FilterField;
import fa.training.userservice.base.crud.spec.FilterOperator;
import lombok.Builder;

@Builder
public class PermissionFilter extends BaseFilter {

        @FilterField(entityField = "resource", operator = FilterOperator.LIKE)
        String resource;

        @FilterField(entityField = "action", operator = FilterOperator.LIKE)
        String action;
}
