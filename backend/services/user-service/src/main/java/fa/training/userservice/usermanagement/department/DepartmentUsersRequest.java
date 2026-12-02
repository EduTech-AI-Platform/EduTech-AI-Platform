package fa.training.userservice.usermanagement.department;

import jakarta.validation.constraints.NotEmpty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DepartmentUsersRequest {

    @NotEmpty(message = "User IDs cannot be empty")
    private List<Long> userIds;
}
