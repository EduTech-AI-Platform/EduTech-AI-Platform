package fa.training.courseservice.course_manager.dtos.responses;

import fa.training.courseservice.course_manager.enums.ProgramStatus;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.LocalDateTime;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TrainingProgramDetailResponse {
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

    Long sourceProgramId;
    String sourceProgramCode;
    String sourceProgramVersion;

    String contentLink;
    String description;

    /** Ordered list of topic assignments with computed stats */
    List<TrainingProgramTopicResponse> programTopics;

    // ---------- Computed summary fields ----------
    /** Total number of topics */
    int totalTopics;

    /** Sum of all topic sessions */
    int totalSessions;

    /** Total training duration in minutes (sum from topic sessions) */
    long totalDurationMinutes;

    Boolean isActive;
    Long rowVersion;
    LocalDateTime createdAt;
    LocalDateTime updatedAt;
    Long createdBy;
    Long updatedBy;
}
