package fa.training.courseservice.course_manager.dtos.requests;

import fa.training.courseservice.course_manager.enums.CalendarBlockType;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.time.LocalDate;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ClassMilestoneTopicRequest {
    Long id;
    String topicCode;
    String topicVersion;
    String topicName;
    LocalDate startDate;
    LocalDate endDate;
    Double maxScore;
    Double passingScore;
    Integer weightedNumber;
    Long calendarBlockId;
    CalendarBlockType blockType;
}
