package fa.training.userservice.usermanagement.rbac.instructor;

import fa.training.userservice.usermanagement.rbac.user.UserDTO;
import jakarta.validation.constraints.Size;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class InstructorDTO extends UserDTO {

    /** Optional. When absent, the account is resolved/created from the email field. */
    Long userId;

    @Size(max = 50, message = "Instructor code must not exceed 50 characters")
    String instructorCode;

    @Size(max = 255, message = "Specialization must not exceed 255 characters")
    String specialization;

    @Size(max = 100, message = "Degree must not exceed 100 characters")
    String degree;

    Integer experienceYears;

    @Size(max = 50, message = "Contract type must not exceed 50 characters")
    String contractType;

    @Size(max = 1000, message = "Bio must not exceed 1000 characters")
    String bio;
}
