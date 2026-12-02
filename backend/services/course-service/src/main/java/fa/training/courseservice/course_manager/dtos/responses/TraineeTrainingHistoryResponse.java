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
public class TraineeTrainingHistoryResponse {
    Long enrollmentId;
    Long trainingClassId;
    String trainingClassCode;
    String trainingClassName;
    EnrollmentStatus status;
    LocalDate enrolledDate;
    LocalDate endedDate;
    String statusReason;
}
