package fa.training.courseservice.course_manager.dtos.responses;

import fa.training.courseservice.course_manager.enums.EnrollmentStatus;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class EnrollmentDetailResponse {
    Long id;
    Long trainingClassId;
    String trainingClassCode;
    String trainingClassName;
    Long traineeId;
    String traineeCode;
    String traineeName;
    String traineeEmail;
    EnrollmentStatus status;
    LocalDate enrolledDate;
    LocalDate endedDate;
    String statusReason;
    Boolean isActive;
    LocalDateTime createdAt;
    LocalDateTime updatedAt;
    Long createdBy;
    Long updatedBy;
}
