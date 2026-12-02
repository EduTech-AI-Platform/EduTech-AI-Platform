package fa.training.courseservice.course_manager.dtos.responses;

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
public class ClassStaffResponse {
    Long id;
    Long trainingClassId;
    Long userId;
    String userCode;
    String userEmail;
    String userFullName;
    Long roleId;
    String roleCode;
    String roleName;
}
