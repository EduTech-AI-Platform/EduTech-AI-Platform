package fa.training.userservice.usermanagement.rbac.role;

import fa.training.userservice.base.crud.dto.BaseFilter;
import fa.training.userservice.base.crud.spec.FilterField;
import fa.training.userservice.base.crud.spec.FilterOperator;
import lombok.Builder;

import java.util.List;

@Builder
public class RoleFilter extends BaseFilter {

        @FilterField(entityField = "permissions.id", operator = FilterOperator.IN)
        List<Long> permissionIds;
}
