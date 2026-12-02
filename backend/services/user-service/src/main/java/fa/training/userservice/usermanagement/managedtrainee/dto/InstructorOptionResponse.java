package fa.training.userservice.usermanagement.managedtrainee.dto;

import fa.training.userservice.usermanagement.rbac.user.UserType;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

/** A user who is TRAINER / MASTER_TRAINER of at least one class (admin instructor picker). */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class InstructorOptionResponse {

    Long userId;
    String userCode;
    String fullName;
    String email;
    UserType userType;
    long teachingClassCount;
}
