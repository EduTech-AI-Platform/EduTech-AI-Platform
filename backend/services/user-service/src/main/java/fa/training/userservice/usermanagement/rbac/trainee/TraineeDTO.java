package fa.training.userservice.usermanagement.rbac.trainee;

import fa.training.userservice.usermanagement.rbac.user.UserDTO;
import jakarta.validation.constraints.Size;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TraineeDTO extends UserDTO {

    /** Optional. When absent, the account is resolved/created from the email field. */
    Long userId;

    @Size(max = 50, message = "Trainee code must not exceed 50 characters")
    String traineeCode;

    @Size(max = 100, message = "Account must not exceed 100 characters")
    String account;

    @Size(max = 150, message = "Personal email must not exceed 150 characters")
    String personalEmail;

    @Size(max = 50, message = "National ID must not exceed 50 characters")
    String nationalId;

    @Size(max = 50, message = "Employee ID must not exceed 50 characters")
    String employeeId;

    @Size(max = 100, message = "Current class must not exceed 100 characters")
    String currentClass;

    @Size(max = 100, message = "Major must not exceed 100 characters")
    String major;

    @Size(max = 255, message = "Faculty must not exceed 255 characters")
    String faculty;

    @Size(max = 255, message = "University must not exceed 255 characters")
    String university;

    Double gpa;

    @Size(max = 50, message = "Graduation date must not exceed 50 characters")
    String graduationDate;

    @Size(max = 100, message = "Language must not exceed 100 characters")
    String language;

    @Size(max = 50, message = "Card ID must not exceed 50 characters")
    String cardId;

    @Size(max = 100, message = "Gitlab username must not exceed 100 characters")
    String gitlabUsername;

    @Size(max = 1000, message = "Note must not exceed 1000 characters")
    String note;

    AcademicStatus academicStatus;

    LocalDate enrollmentDate;
}
