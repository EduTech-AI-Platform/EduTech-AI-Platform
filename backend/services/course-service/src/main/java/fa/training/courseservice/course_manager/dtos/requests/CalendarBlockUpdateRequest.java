package fa.training.courseservice.course_manager.dtos.requests;

import fa.training.courseservice.course_manager.enums.CalendarBlockType;
import jakarta.validation.Valid;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class CalendarBlockUpdateRequest {
    Long id;
    Long classTopicId;
    CalendarBlockType blockType;
    String title;
    Integer sequenceNo;
    Long slotPatternId;
    Integer startSectionNo;
    Long prerequisiteBlockId;
    @Builder.Default
    List<Long> trainerIds = new ArrayList<>();
    @Builder.Default
    List<Long> mentorIds = new ArrayList<>();
    @Valid
    @Builder.Default
    List<CalendarDayUpdateRequest> days = new ArrayList<>();
}
