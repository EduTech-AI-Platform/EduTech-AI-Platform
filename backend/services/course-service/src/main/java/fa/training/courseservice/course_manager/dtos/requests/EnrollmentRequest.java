package fa.training.courseservice.course_manager.dtos.requests;

import fa.training.courseservice.base.crud.dto.BaseDTO;
import fa.training.courseservice.base.crud.dto.OnCreate;
import fa.training.courseservice.course_manager.enums.EnrollmentStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.LocalDate;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class EnrollmentRequest extends BaseDTO {

    @NotNull(groups = OnCreate.class, message = "Training class is required")
    Long trainingClassId;

    @NotNull(groups = OnCreate.class, message = "Trainee is required")
    Long traineeId;

    @NotNull(groups = OnCreate.class, message = "Status is required")
    EnrollmentStatus status;

    @NotNull(groups = OnCreate.class, message = "Enrolled date is required")
    LocalDate enrolledDate;

    LocalDate endedDate;

    @Size(max = 500, message = "Status reason must not exceed 500 characters")
    String statusReason;
}
