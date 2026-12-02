package fa.training.courseservice.course_manager.dtos.responses;

import fa.training.courseservice.course_manager.enums.ContributionType;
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
public class ScheduledActivityResponse {
    Long id;
    Integer orderNo;
    String name;
    Long picId;
    String picCode;
    String picName;
    ContributionType contributionType;
    String contributionTypeDisplay;
    Long trainingFormatId;
    String trainingFormatName;
    Integer durationMinutes;
    Long slotSectionId;
    Integer sectionNo;
    LocalTime fromTime;
    LocalTime toTime;
    Long trainingRoomId;
    String trainingRoomCode;
    String trainingRoomName;
    String venue;
    String notes;
    Long sourceTopicActivityId;
}
