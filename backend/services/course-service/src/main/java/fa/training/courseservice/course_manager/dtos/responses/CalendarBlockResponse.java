package fa.training.courseservice.course_manager.dtos.responses;

import fa.training.courseservice.course_manager.enums.CalendarBlockType;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class CalendarBlockResponse {
    Long id;
    Long classTopicId;
    CalendarBlockType blockType;
    String title;
    Integer sequenceNo;
    Long slotPatternId;
    String slotPatternName;
    String slotPatternCode;
    Integer startSectionNo;
    Long prerequisiteBlockId;
    String prerequisiteBlockTitle;
    @Builder.Default
    List<UserSummaryInfo> trainers = new ArrayList<>();
    @Builder.Default
    List<UserSummaryInfo> mentors = new ArrayList<>();
    LocalDate startDate;
    LocalDate endDate;
    @Builder.Default
    List<CalendarDayResponse> calendarDays = new ArrayList<>();
}
