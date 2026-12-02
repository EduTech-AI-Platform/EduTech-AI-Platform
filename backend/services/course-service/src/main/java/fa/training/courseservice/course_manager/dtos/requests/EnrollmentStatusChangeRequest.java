package fa.training.courseservice.course_manager.dtos.requests;

import fa.training.courseservice.course_manager.enums.EnrollmentStatus;
import jakarta.validation.constraints.NotNull;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.LocalDate;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class EnrollmentStatusChangeRequest {
    @NotNull(message = "New status is required")
    EnrollmentStatus status;

    LocalDate endedDate;

    String statusReason;
}
