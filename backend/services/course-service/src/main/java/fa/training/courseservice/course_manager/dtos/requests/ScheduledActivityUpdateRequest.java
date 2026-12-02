package fa.training.courseservice.course_manager.dtos.requests;

import fa.training.courseservice.course_manager.enums.ContributionType;
import jakarta.validation.constraints.NotBlank;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.time.LocalTime;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ScheduledActivityUpdateRequest {
    Long id;
    Integer orderNo;
    @NotBlank(message = "Activity name is required")
    String name;
    Long picId;
    ContributionType contributionType;
    Long trainingFormatId;
    Integer durationMinutes;
    Long slotSectionId;
    LocalTime fromTime;
    LocalTime toTime;
    Long trainingRoomId;
    String trainingRoomCode;
    String trainingRoomName;
    String venue;
    String notes;
    Long sourceTopicActivityId;
}
