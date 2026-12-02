package fa.training.courseservice.course_manager.dtos.responses;

import fa.training.courseservice.course_manager.enums.EnrollmentStatus;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.LocalDate;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ClassTraineeRosterResponse {
    Long id;
    Long traineeId;
    String traineeCode;
    String fullName;
    String fptAccount;
    String personalEmail;
    String nationalId;
    String employeeId;
    String cardId;
    LocalDate dateOfBirth;
    String gender;
    String phone;
    String university;
    Double universityGpa;
    EnrollmentStatus status;
    LocalDate enrolledDate;
    LocalDate endedDate;
    String statusReason;
}
