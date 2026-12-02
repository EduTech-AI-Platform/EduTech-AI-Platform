package fa.training.courseservice.course_manager.dtos.responses;

import fa.training.courseservice.course_manager.enums.ProgramStatus;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.LocalDateTime;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TrainingProgramSummaryResponse {
    Long id;
    String code;
    String version;
    String name;

    Long technicalGroupId;
    String technicalGroupCode;
    String technicalGroupName;

    Long academyBrandId;
    String academyBrandCode;
    String academyBrandName;

    ProgramStatus status;

    /** Total number of topics assigned to this program */
    int totalTopics;

    Boolean isActive;
    LocalDateTime updatedAt;
    Long updatedBy;
}
