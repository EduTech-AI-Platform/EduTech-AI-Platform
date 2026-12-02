package fa.training.userservice.usermanagement.rbac.assignment;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
public class RoleAssignmentUpdateRequest {
    @NotNull
    private List<@Valid RoleAssignmentRequest> assignments;
}