package fa.training.userservice.usermanagement.managedtrainee.dto;

import fa.training.userservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.userservice.base.dataio.exporter.annotation.ExportField;
import fa.training.userservice.usermanagement.managedtrainee.enums.EnrollmentStatus;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.time.LocalDate;

/** One trainee row (one enrollment) of a class managed by an instructor. Also used as export row. */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
@ExportEntity(fileName = "managed_trainees", sheetName = "Trainees")
public class ManagedTraineeResponse {

    Long enrollmentId;

    Long traineeId;

    @ExportField(name = "Trainee Code")
    String traineeCode;

    @ExportField(name = "Full Name")
    String fullName;

    @ExportField(name = "Email")
    String email;

    @ExportField(name = "FPT Account")
    String fptAccount;

    @ExportField(name = "Enrollment Status")
    EnrollmentStatus enrollmentStatus;

    @ExportField(name = "Enrolled Date")
    LocalDate enrolledDate;
}
