package fa.training.userservice.usermanagement.rbac.user;

import fa.training.userservice.base.crud.dto.BaseFilter;
import fa.training.userservice.base.crud.spec.FilterField;
import fa.training.userservice.base.crud.spec.FilterOperator;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserFilter extends BaseFilter {

    @FilterField(entityField = "roleAssignments.role.id", operator = FilterOperator.IN)
    List<Long> roleIds;

    @FilterField(entityField = "departments.id", operator = FilterOperator.IN)
    List<Long> departmentIds;

    @FilterField(entityField = "userCode")
    String userCode;

    @FilterField(entityField = "phone")
    String phone;

    @FilterField(entityField = "gender")
    Gender gender;

    @FilterField(entityField = "status")
    UserStatus status;

    @FilterField(entityField = "status", operator = FilterOperator.NOT_EQUAL)
    UserStatus excludedStatus;
}
