package fa.training.courseservice.course_manager.dtos.responses;

import lombok.*;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TrainingProgramTopicResponse {
    Long id;
    int displayOrder;

    Long topicId;
    String topicCode;
    String topicVersion;
    String topicName;

    /** Total sessions/days for this topic (sum of all chapters) */
    int totalSessions;

    /** Total training duration in minutes */
    long totalDurationMinutes;
}
