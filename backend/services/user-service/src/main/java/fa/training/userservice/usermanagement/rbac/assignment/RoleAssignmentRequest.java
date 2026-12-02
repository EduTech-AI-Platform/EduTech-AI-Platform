package fa.training.userservice.usermanagement.rbac.assignment;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class RoleAssignmentRequest {
    @NotNull
    private Long roleId;

    @NotNull
    private ScopeType scopeType;

    private Long departmentId;
}