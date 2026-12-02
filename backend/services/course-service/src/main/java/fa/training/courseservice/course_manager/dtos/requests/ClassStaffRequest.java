package fa.training.courseservice.course_manager.dtos.requests;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ClassStaffRequest {

    @NotNull(message = "User ID is required")
    @Positive(message = "User ID must be greater than 0")
    Long userId;

    @NotNull(message = "Staff role ID is required")
    @Positive(message = "Staff role ID must be greater than 0")
    Long roleId;
}
